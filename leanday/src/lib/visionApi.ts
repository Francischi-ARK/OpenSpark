import { findFoodByName, listFoodNames, macrosForGrams } from './foodDb'
import { hasVisionKey, loadSettings } from './settings'
import type { ClarifyingQuestion, RecognitionDraft, RecognizedFoodLine } from './recognize'
import { buildDraft, lineFromEntryPublic, uid } from './recognize'

export interface VisionFoodHit {
  name: string
  grams: number
  confidence: number
}

interface ModelPayload {
  items?: { name?: string; grams?: number; confidence?: number }[]
  question?: {
    prompt?: string
    options?: { label?: string; portionScale?: number }[]
  }
}

/** Map raw model output (server or direct call) onto the food DB + draft contract. */
export function draftFromModelPayload(
  parsed: ModelPayload,
  imageDataUrl: string,
): RecognitionDraft | null {
  const hits: VisionFoodHit[] = (parsed.items ?? [])
    .map((it) => ({
      name: String(it.name ?? '').trim(),
      grams: Number(it.grams) || 0,
      confidence: Number(it.confidence) || 0.7,
    }))
    .filter((it) => it.name && it.grams > 0)

  if (hits.length === 0) return null

  const lines: RecognizedFoodLine[] = []
  for (const hit of hits) {
    const entry = findFoodByName(hit.name)
    if (!entry) {
      // Unknown dish: mid calorie density, wider spread, lower confidence
      const kcalPer100g = 140
      const grams = Math.round(hit.grams)
      const kcal = Math.round((kcalPer100g * grams) / 100)
      const spread = Math.max(50, Math.round(kcal * 0.2))
      lines.push({
        dbId: `unknown-${uid()}`,
        name: hit.name,
        baseGrams: grams,
        estimatedGrams: grams,
        kcalPer100g,
        kcalMin: Math.max(0, kcal - spread),
        kcalMax: kcal + spread,
        confidence: hit.confidence * 0.7,
      })
      continue
    }
    const grams = Math.round(hit.grams || entry.defaultGrams)
    const macros = macrosForGrams(entry, grams)
    lines.push(lineFromEntryPublic(entry, grams, grams, hit.confidence, macros))
  }

  const primary = findFoodByName(hits[0].name)
  const question: ClarifyingQuestion = parsed.question?.options?.length
    ? {
        id: 'model',
        prompt: parsed.question.prompt || '分量大概怎样？',
        options: parsed.question.options.map((o, i) => ({
          id: `opt-${i}`,
          label: o.label || `选项${i + 1}`,
          portionScale: Number(o.portionScale) || 1,
        })),
      }
    : primary?.typicalQuestion || {
        id: 'plate',
        prompt: '大约吃了多少？',
        options: [
          { id: 'half', label: '一半', portionScale: 0.5 },
          { id: 'most', label: '大半', portionScale: 0.75 },
          { id: 'all', label: '全部', portionScale: 1 },
        ],
      }

  const defaultOpt = question.options[1] ?? question.options[0]
  return buildDraft(lines, question, defaultOpt.id, imageDataUrl)
}

/** Preferred path: LeanDay recognize worker (key stays server-side). */
export async function recognizeViaServer(imageDataUrl: string): Promise<RecognitionDraft | null> {
  const settings = loadSettings()
  const base = settings.recognizerUrl.trim().replace(/\/$/, '')
  if (!base) return null

  const res = await fetch(`${base}/recognize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageDataUrl,
      foodNames: listFoodNames().slice(0, 150),
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`识图服务失败：${res.status} ${text.slice(0, 160)}`)
  }

  const parsed = (await res.json()) as ModelPayload
  return draftFromModelPayload(parsed, imageDataUrl)
}

/**
 * Fallback path: call an OpenAI-compatible API directly with a locally
 * stored key. Personal use only — the worker path is preferred.
 */
export async function recognizeWithVisionApi(imageDataUrl: string): Promise<RecognitionDraft | null> {
  const settings = loadSettings()
  if (!hasVisionKey(settings)) return null

  const names = listFoodNames().slice(0, 120).join('、')
  const body = {
    model: settings.visionModel,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          '你是中餐营养估算助手。根据餐盘照片识别食物。只输出 JSON：{"items":[{"name":"菜名","grams":估算克数,"confidence":0到1}],"question":{"prompt":"最关键的一个分量问题","options":[{"label":"选项","portionScale":0.5到1.5}]}}。name 尽量匹配给定中餐名单；估克数要保守；question 只问一个最影响热量的问题。',
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `可选菜名名单：${names}\n请识别图中食物并估算每人份克数。`,
          },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
  }

  const res = await fetch(`${settings.visionBaseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.visionApiKey.trim()}`,
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`识图接口失败：${res.status} ${text.slice(0, 160)}`)
  }

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = json.choices?.[0]?.message?.content
  if (!content) throw new Error('识图无返回内容')

  return draftFromModelPayload(JSON.parse(content) as ModelPayload, imageDataUrl)
}
