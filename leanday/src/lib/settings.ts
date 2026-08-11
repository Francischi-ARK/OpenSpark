const KEY = 'leanday.settings'

export interface AppSettings {
  /** Preferred: LeanDay recognize worker URL (key stays server-side). */
  recognizerUrl: string
  /** Fallback: OpenAI-compatible API key for vision recognition (stored locally). */
  visionApiKey: string
  /** Default OpenAI; can be OpenRouter etc. */
  visionBaseUrl: string
  visionModel: string
  /** User opted into gentle weekly rebalance suggestions (not forced cuts). */
  steadyWeek: boolean
}

const DEFAULTS: AppSettings = {
  recognizerUrl: '',
  visionApiKey: '',
  visionBaseUrl: 'https://api.openai.com/v1',
  visionModel: 'gpt-4o-mini',
  steadyWeek: false,
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULTS }
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AppSettings>) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveSettings(settings: AppSettings) {
  localStorage.setItem(KEY, JSON.stringify(settings))
}

export function hasVisionKey(settings = loadSettings()): boolean {
  return Boolean(settings.visionApiKey.trim())
}

export function hasRecognizer(settings = loadSettings()): boolean {
  return Boolean(settings.recognizerUrl.trim()) || hasVisionKey(settings)
}
