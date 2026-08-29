const OPENAI_URL = 'https://api.openai.com/v1/responses'
const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_FOODS = 120

export class RecognitionError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function approximateDataUrlBytes(dataUrl) {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return Infinity
  return Math.ceil((dataUrl.length - comma - 1) * 0.75)
}

function validateBody(body) {
  if (!body || typeof body !== 'object') {
    throw new RecognitionError(400, 'invalid_request', '请求内容无效。')
  }

  const { imageDataUrl, knownFoods } = body
  if (
    typeof imageDataUrl !== 'string' ||
    !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(imageDataUrl)
  ) {
    throw new RecognitionError(400, 'invalid_image', '请上传 JPEG、PNG 或 WebP 图片。')
  }
  if (approximateDataUrlBytes(imageDataUrl) > MAX_IMAGE_BYTES) {
    throw new RecognitionError(413, 'image_too_large', '图片不能超过 8 MB。')
  }
  if (!Array.isArray(knownFoods) || knownFoods.length === 0 || knownFoods.length > MAX_FOODS) {
    throw new RecognitionError(400, 'invalid_food_list', '食物白名单无效。')
  }

  const foods = [...new Set(knownFoods.filter((x) => typeof x === 'string' && x.trim()))]
  if (foods.length === 0) {
    throw new RecognitionError(400, 'invalid_food_list', '食物白名单不能为空。')
  }
  return { imageDataUrl, foods }
}

function outputText(response) {
  if (typeof response.output_text === 'string') return response.output_text
  for (const item of response.output ?? []) {
    for (const content of item.content ?? []) {
      if (content.type === 'output_text' && typeof content.text === 'string') return content.text
    }
  }
  return ''
}

function schemaFor(foods) {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      items: {
        type: 'array',
        minItems: 1,
        maxItems: 6,
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            name: { type: 'string', enum: foods },
            estimatedGrams: { type: 'integer', minimum: 10, maximum: 1500 },
            confidence: { type: 'number', minimum: 0, maximum: 1 },
          },
          required: ['name', 'estimatedGrams', 'confidence'],
        },
      },
    },
    required: ['items'],
  }
}

export async function recognizeImage(body, env = process.env, fetchImpl = fetch) {
  const { imageDataUrl, foods } = validateBody(body)
  const apiKey = env.OPENAI_API_KEY
  if (!apiKey) {
    throw new RecognitionError(503, 'recognition_not_configured', '真实识别服务尚未配置。')
  }

  const model = env.OPENAI_VISION_MODEL || 'gpt-5.4-mini'
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 24_000)
  let upstream
  try {
    upstream = await fetchImpl(OPENAI_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 500,
        input: [
          {
            role: 'system',
            content:
              '你是 LeanDay 的中餐识别器。只识别照片中实际可见且用户可能吃掉的食物。必须从给定白名单选择最接近的名称；无法精确判断时降低 confidence。estimatedGrams 是可食用部分估重。不要计算热量。',
          },
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: `识别这顿饭。可选食物：${foods.join('、')}`,
              },
              { type: 'input_image', image_url: imageDataUrl, detail: 'high' },
            ],
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'leanday_food_recognition',
            strict: true,
            schema: schemaFor(foods),
          },
        },
      }),
    })
  } catch {
    throw new RecognitionError(
      controller.signal.aborted ? 504 : 502,
      controller.signal.aborted ? 'recognition_timeout' : 'recognition_unavailable',
      controller.signal.aborted ? '识别超时，请直接重试。' : '识别服务暂时无法连接，请稍后重试。',
    )
  } finally {
    clearTimeout(timeout)
  }

  if (!upstream.ok) {
    const requestId = upstream.headers.get('x-request-id')
    throw new RecognitionError(
      upstream.status === 429 ? 429 : 502,
      upstream.status === 429 ? 'rate_limited' : 'recognition_failed',
      upstream.status === 429 ? '识别请求较多，请稍后再试。' : `识别服务返回错误${requestId ? `（${requestId}）` : ''}。`,
    )
  }

  const response = await upstream.json()
  let parsed
  try {
    parsed = JSON.parse(outputText(response))
  } catch {
    throw new RecognitionError(502, 'invalid_model_output', '识别结果格式异常，请重新拍照。')
  }

  if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new RecognitionError(422, 'food_not_found', '没有识别出可记录的食物。')
  }

  return {
    items: parsed.items,
    source: 'openai',
    model,
  }
}

export function errorResponse(error) {
  const known = error instanceof RecognitionError
  return {
    status: known ? error.status : 500,
    body: {
      error: {
        code: known ? error.code : 'internal_error',
        message: known ? error.message : '服务暂时不可用。',
      },
    },
  }
}
