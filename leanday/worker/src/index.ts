/**
 * LeanDay recognize worker — thin server that keeps the model API key
 * off the client. Deploy on Cloudflare Workers.
 *
 * POST /recognize  { imageDataUrl: string, foodNames?: string[] }
 *   -> { items: [{ name, grams, confidence }], question?: { prompt, options: [{ label, portionScale }] } }
 *
 * Secrets / vars (wrangler secret put / wrangler.toml vars):
 *   OPENAI_API_KEY   required
 *   OPENAI_BASE_URL  optional, default https://api.openai.com/v1
 *   MODEL            optional, default gpt-4o-mini
 *   ALLOWED_ORIGIN   optional, default * (tighten after Pages URL is stable)
 *
 * Photos are forwarded to the model and never stored by this worker.
 */

export interface Env {
  OPENAI_API_KEY: string
  OPENAI_BASE_URL?: string
  MODEL?: string
  ALLOWED_ORIGIN?: string
}

const MAX_BODY_BYTES = 5 * 1024 * 1024

function corsHeaders(env: Env): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  }
}

function json(env: Env, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(env) },
  })
}

const SYSTEM_PROMPT =
  '你是中餐营养估算助手。根据餐盘照片识别食物。只输出 JSON：' +
  '{"items":[{"name":"菜名","grams":估算克数,"confidence":0到1}],' +
  '"question":{"prompt":"最关键的一个分量问题","options":[{"label":"选项","portionScale":0.5到1.5}]}}。' +
  'name 尽量匹配给定中餐名单；估克数要保守；question 只问一个最影响热量的问题。'

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) })
    }

    const url = new URL(request.url)
    if (request.method !== 'POST' || url.pathname !== '/recognize') {
      return json(env, 404, { error: 'POST /recognize only' })
    }

    if (!env.OPENAI_API_KEY) {
      return json(env, 500, { error: 'worker missing OPENAI_API_KEY secret' })
    }

    const contentLength = Number(request.headers.get('content-length') || 0)
    if (contentLength > MAX_BODY_BYTES) {
      return json(env, 413, { error: 'image too large (max 5MB); compress before upload' })
    }

    let payload: { imageDataUrl?: string; foodNames?: string[] }
    try {
      payload = (await request.json()) as typeof payload
    } catch {
      return json(env, 400, { error: 'invalid JSON body' })
    }

    const imageDataUrl = payload.imageDataUrl || ''
    if (!imageDataUrl.startsWith('data:image/')) {
      return json(env, 400, { error: 'imageDataUrl must be a data:image/* URL' })
    }

    const names = (payload.foodNames || []).slice(0, 150).join('、')
    const baseUrl = (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')

    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.MODEL || 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: `可选菜名名单：${names}\n请识别图中食物并估算每人份克数。` },
              { type: 'image_url', image_url: { url: imageDataUrl } },
            ],
          },
        ],
      }),
    })

    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 300)
      return json(env, 502, { error: `model call failed: ${upstream.status}`, detail })
    }

    const data = (await upstream.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const content = data.choices?.[0]?.message?.content
    if (!content) {
      return json(env, 502, { error: 'model returned no content' })
    }

    try {
      const parsed = JSON.parse(content) as {
        items?: { name?: string; grams?: number; confidence?: number }[]
        question?: { prompt?: string; options?: { label?: string; portionScale?: number }[] }
      }
      const items = (parsed.items || [])
        .map((it) => ({
          name: String(it.name || '').trim(),
          grams: Math.max(0, Number(it.grams) || 0),
          confidence: Math.min(1, Math.max(0, Number(it.confidence) || 0.7)),
        }))
        .filter((it) => it.name && it.grams > 0)
        .slice(0, 8)
      if (items.length === 0) {
        return json(env, 422, { error: 'no food recognized' })
      }
      return json(env, 200, { items, question: parsed.question })
    } catch {
      return json(env, 502, { error: 'model output was not valid JSON' })
    }
  },
}
