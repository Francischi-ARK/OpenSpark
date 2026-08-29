import { CHINESE_FOOD_DB, findFoodByName, macrosForGrams } from './foodDb'
import type { FoodItem } from './types'

export interface RecognizedFoodLine {
  dbId: string
  name: string
  /** Grams before clarifying-question scale (primary item). */
  baseGrams: number
  estimatedGrams: number
  kcalPer100g: number
  kcalMin: number
  kcalMax: number
  confidence: number
}

export interface ClarifyingQuestion {
  id: string
  prompt: string
  options: { id: string; label: string; portionScale: number }[]
}

/** Structured draft before user confirms — never auto-commit exact kcal. */
export interface RecognitionDraft {
  id: string
  imageDataUrl?: string
  lines: RecognizedFoodLine[]
  displayName: string
  kcalMin: number
  kcalMax: number
  /** Midpoint used only after confirm */
  kcalMid: number
  confidence: number
  question: ClarifyingQuestion
  selectedOptionId: string
  portionNote: string
  isEstimate: true
  source: 'openai' | 'demo'
  model?: string
  wasEdited: boolean
  recognitionMs: number
}

interface RecognitionApiResult {
  items: { name: string; estimatedGrams: number; confidence: number }[]
  source: 'openai'
  model: string
}

export class RecognitionRequestError extends Error {
  readonly code: string
  readonly status: number

  constructor(
    message: string,
    code: string,
    status = 0,
  ) {
    super(message)
    this.code = code
    this.status = status
  }
}

export function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function lineFromEntry(
  entry: { id: string; name: string; kcalPer100g: number },
  baseGrams: number,
  estimatedGrams: number,
  confidence: number,
  macros: { kcal: number },
): RecognizedFoodLine {
  const spread = Math.max(40, Math.round(macros.kcal * 0.14))
  return {
    dbId: entry.id,
    name: entry.name,
    baseGrams,
    estimatedGrams,
    kcalPer100g: entry.kcalPer100g,
    kcalMin: Math.max(0, macros.kcal - spread),
    kcalMax: macros.kcal + spread,
    confidence,
  }
}

/**
 * Demo recognizer that returns the production contract.
 * Later: call thin server → multimodal model → map names onto foodDb.
 */
async function demoRecognition(imageDataUrl: string): Promise<RecognitionDraft> {
  await new Promise((r) => setTimeout(r, 800 + Math.random() * 500))

  const templates: { mains: string[]; sides?: string[] }[] = [
    { mains: ['宫保鸡丁'], sides: ['白米饭'] },
    { mains: ['番茄炒蛋'], sides: ['白米饭'] },
    { mains: ['鸡胸肉沙拉'] },
    { mains: ['牛肉面'] },
    { mains: ['麻辣烫'] },
    { mains: ['清蒸鱼'], sides: ['白灼西兰花', '白米饭'] },
    { mains: ['燕麦酸奶碗'] },
  ]

  const pick = templates[Math.floor(Math.random() * templates.length)]
  const names = [...pick.mains, ...(pick.sides ?? [])]
  const lines: RecognizedFoodLine[] = names.map((name) => {
    const entry = findFoodByName(name)!
    const baseGrams = Math.round(entry.defaultGrams * (0.9 + Math.random() * 0.2))
    const macros = macrosForGrams(entry, baseGrams)
    return lineFromEntry(entry, baseGrams, baseGrams, 0.72 + Math.random() * 0.2, macros)
  })

  const primary = findFoodByName(pick.mains[0])!
  const question = primary.typicalQuestion
  const defaultOption = question.options[1] ?? question.options[0]

  return buildDraft(lines, question, defaultOption.id, imageDataUrl, 'demo')
}

function apiUrl(): string {
  const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
  if (window.location.protocol === 'capacitor:' && !base) {
    throw new RecognitionRequestError(
      'iOS 构建尚未配置线上识别服务地址。',
      'api_base_url_missing',
    )
  }
  if (base && !import.meta.env.DEV && !base.startsWith('https://')) {
    throw new RecognitionRequestError('识别服务必须使用 HTTPS。', 'insecure_api_url')
  }
  return `${base}/api/recognize`
}

export interface RecognitionServiceHealth {
  ok: boolean
  configured: boolean
}

export async function checkRecognitionService(): Promise<RecognitionServiceHealth> {
  const recognizeUrl = apiUrl()
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 5_000)
  try {
    const response = await fetch(recognizeUrl.replace(/\/recognize$/, '/health'), {
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) return { ok: false, configured: false }
    const body = (await response.json()) as { ok?: boolean; recognitionConfigured?: boolean }
    return { ok: body.ok === true, configured: body.recognitionConfigured === true }
  } catch {
    return { ok: false, configured: false }
  } finally {
    window.clearTimeout(timeout)
  }
}

async function requestRecognition(imageDataUrl: string): Promise<RecognitionApiResult> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 25_000)
  let response: Response
  try {
    response = await fetch(apiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        imageDataUrl,
        knownFoods: CHINESE_FOOD_DB.map((food) => food.name),
      }),
    })
  } catch (error) {
    if (error instanceof RecognitionRequestError) throw error
    if (controller.signal.aborted) {
      throw new RecognitionRequestError('识别超过 25 秒，请直接重试这张照片。', 'request_timeout')
    }
    throw new RecognitionRequestError('无法连接识别服务，请检查网络后重试。', 'network_error')
  } finally {
    window.clearTimeout(timeout)
  }
  const body = (await response.json().catch(() => null)) as
    | RecognitionApiResult
    | { error?: { code?: string; message?: string } }
    | null
  if (!response.ok || !body || !('items' in body)) {
    const apiError = body && 'error' in body ? body.error : undefined
    throw new RecognitionRequestError(
      apiError?.message || '识别失败。',
      apiError?.code || 'recognition_failed',
      response.status,
    )
  }
  return body
}

/** Uses the real service when configured; development can visibly fall back to demo data. */
export async function recognizeFoodFromImage(imageDataUrl: string): Promise<RecognitionDraft> {
  const startedAt = performance.now()
  try {
    const result = await requestRecognition(imageDataUrl)
    const lines = result.items.flatMap((item) => {
      const entry = findFoodByName(item.name)
      if (!entry) return []
      const grams = Math.max(10, Math.min(1500, Math.round(item.estimatedGrams)))
      return [lineFromEntry(entry, grams, grams, item.confidence, macrosForGrams(entry, grams))]
    })
    if (lines.length === 0) throw new Error('照片里没有识别出白名单中的食物。')

    // Ask about the item with the largest calorie uncertainty first.
    lines.sort((a, b) => b.kcalMax - b.kcalMin - (a.kcalMax - a.kcalMin))
    const primary = CHINESE_FOOD_DB.find((food) => food.id === lines[0].dbId)!
    const defaultOption = primary.typicalQuestion.options.find((option) => option.portionScale === 1)
      ?? primary.typicalQuestion.options[0]
    const draft = buildDraft(
      lines,
      primary.typicalQuestion,
      defaultOption.id,
      imageDataUrl,
      'openai',
      result.model,
    )
    return { ...draft, recognitionMs: Math.round(performance.now() - startedAt) }
  } catch (error) {
    const allowDemo = import.meta.env.DEV && import.meta.env.VITE_ALLOW_DEMO_RECOGNITION !== 'false'
    const isUnconfigured =
      error instanceof RecognitionRequestError && error.code === 'recognition_not_configured'
    if (!allowDemo || !isUnconfigured) throw error
    const draft = await demoRecognition(imageDataUrl)
    return { ...draft, recognitionMs: Math.round(performance.now() - startedAt) }
  }
}

export function buildDraft(
  lines: RecognizedFoodLine[],
  question: ClarifyingQuestion,
  selectedOptionId: string,
  imageDataUrl?: string,
  source: RecognitionDraft['source'] = 'demo',
  model?: string,
): RecognitionDraft {
  const option = question.options.find((o) => o.id === selectedOptionId) ?? question.options[0]
  const scaled = lines.map((line, index) => {
    const entry = CHINESE_FOOD_DB.find((f) => f.id === line.dbId)
    if (!entry) return line
    const scale = index === 0 ? option.portionScale : 1
    const estimatedGrams = Math.round(line.baseGrams * scale)
    const macros = macrosForGrams(entry, estimatedGrams)
    return lineFromEntry(entry, line.baseGrams, estimatedGrams, line.confidence, macros)
  })

  const kcalMin = scaled.reduce((s, l) => s + l.kcalMin, 0)
  const kcalMax = scaled.reduce((s, l) => s + l.kcalMax, 0)
  const kcalMid = Math.round((kcalMin + kcalMax) / 2)
  const confidence = scaled.reduce((s, l) => s + l.confidence, 0) / scaled.length

  return {
    id: uid(),
    imageDataUrl,
    lines: scaled,
    displayName: scaled.map((l) => l.name).join(' + '),
    kcalMin,
    kcalMax,
    kcalMid,
    confidence,
    question,
    selectedOptionId: option.id,
    portionNote: option.label,
    isEstimate: true,
    source,
    model,
    wasEdited: false,
    recognitionMs: 0,
  }
}

export function applyClarifyingOption(draft: RecognitionDraft, optionId: string): RecognitionDraft {
  const next = buildDraft(
    draft.lines,
    draft.question,
    optionId,
    draft.imageDataUrl,
    draft.source,
    draft.model,
  )
  return {
    ...next,
    id: draft.id,
    recognitionMs: draft.recognitionMs,
    wasEdited: draft.wasEdited || optionId !== draft.selectedOptionId,
  }
}

export function updateDraftLine(
  draft: RecognitionDraft,
  index: number,
  update: { dbId?: string; estimatedGrams?: number },
): RecognitionDraft {
  const changedPrimary = index === 0 && update.dbId && update.dbId !== draft.lines[0]?.dbId
  const primaryEntry = changedPrimary
    ? CHINESE_FOOD_DB.find((food) => food.id === update.dbId)
    : undefined
  const question = primaryEntry?.typicalQuestion ?? draft.question
  const selectedOptionId = primaryEntry
    ? question.options.find((x) => x.portionScale === 1)?.id ?? question.options[0].id
    : draft.selectedOptionId
  const option = question.options.find((x) => x.id === selectedOptionId)
  const lines = draft.lines.map((line, lineIndex) => {
    if (lineIndex !== index) return line
    const entry = CHINESE_FOOD_DB.find((food) => food.id === (update.dbId ?? line.dbId))
    if (!entry) return line
    const estimatedGrams = Math.max(
      10,
      Math.min(1500, Math.round(update.estimatedGrams ?? line.estimatedGrams)),
    )
    const scale = lineIndex === 0 ? option?.portionScale ?? 1 : 1
    return lineFromEntry(
      entry,
      Math.round(estimatedGrams / scale),
      estimatedGrams,
      line.confidence,
      macrosForGrams(entry, estimatedGrams),
    )
  })
  const next = buildDraft(
    lines,
    question,
    selectedOptionId,
    draft.imageDataUrl,
    draft.source,
    draft.model,
  )
  return { ...next, id: draft.id, recognitionMs: draft.recognitionMs, wasEdited: true }
}

export function confirmDraftToFood(draft: RecognitionDraft): FoodItem {
  let protein = 0
  let carbs = 0
  let fat = 0
  for (const line of draft.lines) {
    const entry = CHINESE_FOOD_DB.find((f) => f.id === line.dbId)
    if (!entry) continue
    const m = macrosForGrams(entry, line.estimatedGrams)
    protein += m.proteinG
    carbs += m.carbsG
    fat += m.fatG
  }

  return {
    id: uid(),
    name: draft.displayName,
    kcal: draft.kcalMid,
    kcalMin: draft.kcalMin,
    kcalMax: draft.kcalMax,
    proteinG: Math.round(protein),
    carbsG: Math.round(carbs),
    fatG: Math.round(fat),
    portion: `${draft.portionNote} · 估算`,
    confidence: draft.confidence,
    // localStorage cannot safely hold full camera photos; retain only already-small thumbnails.
    imageDataUrl:
      draft.imageDataUrl && draft.imageDataUrl.length <= 200_000 ? draft.imageDataUrl : undefined,
    loggedAt: new Date().toISOString(),
    isEstimate: true,
    recognitionSource: draft.source,
    recognitionModel: draft.model,
    wasCorrected: draft.wasEdited,
    recognitionMs: draft.recognitionMs,
  }
}

export function createManualFood(partial: {
  name: string
  kcal: number
  portion?: string
}): FoodItem {
  return {
    id: uid(),
    name: partial.name,
    kcal: partial.kcal,
    kcalMin: partial.kcal,
    kcalMax: partial.kcal,
    proteinG: Math.round((partial.kcal * 0.15) / 4),
    carbsG: Math.round((partial.kcal * 0.45) / 4),
    fatG: Math.round((partial.kcal * 0.35) / 9),
    portion: partial.portion ?? '自定义',
    confidence: 1,
    loggedAt: new Date().toISOString(),
    isEstimate: false,
    recognitionSource: 'manual',
  }
}

export function cloneFood(food: FoodItem): FoodItem {
  return {
    ...food,
    id: uid(),
    loggedAt: new Date().toISOString(),
    imageDataUrl: undefined,
  }
}
