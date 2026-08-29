export const RECOGNITION_METRICS_KEY = 'leanday.recognitionMetrics'
const LIMIT = 100

export interface RecognitionMetric {
  id: string
  loggedAt: string
  status: 'recognized' | 'confirmed' | 'failed' | 'cancelled'
  source?: 'openai' | 'demo'
  recognitionMs?: number
  originalBytes?: number
  uploadBytes?: number
  wasCorrected?: boolean
  errorCode?: string
}

export interface RecognitionSummary {
  attempts: number
  confirmed: number
  failures: number
  correctionRate: number
  medianMs: number
}

export function loadRecognitionMetrics(): RecognitionMetric[] {
  try {
    return JSON.parse(localStorage.getItem(RECOGNITION_METRICS_KEY) || '[]') as RecognitionMetric[]
  } catch {
    return []
  }
}

export function updateRecognitionMetric(
  id: string,
  update: Omit<Partial<RecognitionMetric>, 'id'>,
): void {
  const metrics = loadRecognitionMetrics()
  const existing = metrics.find((metric) => metric.id === id)
  const next: RecognitionMetric = {
    id,
    loggedAt: existing?.loggedAt ?? new Date().toISOString(),
    status: existing?.status ?? 'recognized',
    ...existing,
    ...update,
  }
  localStorage.setItem(
    RECOGNITION_METRICS_KEY,
    JSON.stringify([next, ...metrics.filter((metric) => metric.id !== id)].slice(0, LIMIT)),
  )
}

export function clearRecognitionMetrics(): void {
  localStorage.removeItem(RECOGNITION_METRICS_KEY)
}

export function recognitionSummary(metrics = loadRecognitionMetrics()): RecognitionSummary {
  const attempts = metrics.length
  const confirmed = metrics.filter((metric) => metric.status === 'confirmed')
  const failures = metrics.filter((metric) => metric.status === 'failed').length
  const durations = metrics
    .map((metric) => metric.recognitionMs)
    .filter((value): value is number => typeof value === 'number')
    .sort((a, b) => a - b)
  const corrected = confirmed.filter((metric) => metric.wasCorrected).length
  return {
    attempts,
    confirmed: confirmed.length,
    failures,
    correctionRate: confirmed.length ? corrected / confirmed.length : 0,
    medianMs: durations.length ? durations[Math.floor(durations.length / 2)] : 0,
  }
}
