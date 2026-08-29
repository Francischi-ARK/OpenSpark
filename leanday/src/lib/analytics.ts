const KEY = 'leanday.analytics'
const LIMIT = 300

export type AnalyticsEventName =
  | 'app_opened'
  | 'onboarding_completed'
  | 'photo_started'
  | 'photo_recognized'
  | 'photo_confirmed'
  | 'photo_failed'
  | 'manual_food_added'
  | 'quick_food_added'
  | 'water_added'
  | 'weight_added'
  | 'history_opened'
  | 'plan_suggestion_applied'
  | 'reminders_saved'
  | 'health_sync_started'
  | 'health_sync_completed'
  | 'health_sync_failed'
  | 'app_error'

export interface AnalyticsEvent {
  id: string
  name: AnalyticsEventName
  occurredAt: string
  properties: Record<string, string | number | boolean>
}

const ALLOWED_PROPERTIES = new Set([
  'source', 'status', 'surface', 'meal', 'native', 'corrected', 'count', 'durationMs',
])

export function trackEvent(
  name: AnalyticsEventName,
  properties: Record<string, unknown> = {},
): AnalyticsEvent {
  const event: AnalyticsEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    occurredAt: new Date().toISOString(),
    properties: sanitizeProperties(properties),
  }
  saveAnalyticsEvents([event, ...loadAnalyticsEvents()])
  void deliverIfAllowed(event)
  return event
}

export function loadAnalyticsEvents(): AnalyticsEvent[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]') as unknown
    if (!Array.isArray(value)) return []
    return value.filter(isAnalyticsEvent).slice(0, LIMIT)
  } catch {
    return []
  }
}

export function clearAnalyticsEvents(): void {
  localStorage.removeItem(KEY)
}

export function analyticsEventCount(): number {
  return loadAnalyticsEvents().length
}

export function sanitizeProperties(properties: Record<string, unknown>): Record<string, string | number | boolean> {
  const safe: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(properties)) {
    if (!ALLOWED_PROPERTIES.has(key)) continue
    if (typeof value === 'boolean') safe[key] = value
    if (typeof value === 'number' && Number.isFinite(value)) safe[key] = Math.round(value)
    if (typeof value === 'string') safe[key] = value.slice(0, 40)
  }
  return safe
}

function saveAnalyticsEvents(events: AnalyticsEvent[]) {
  localStorage.setItem(KEY, JSON.stringify(events.slice(0, LIMIT)))
}

function isAnalyticsEvent(value: unknown): value is AnalyticsEvent {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<AnalyticsEvent>
  return typeof item.id === 'string'
    && typeof item.name === 'string'
    && typeof item.occurredAt === 'string'
    && Boolean(item.properties && typeof item.properties === 'object')
}

async function deliverIfAllowed(event: AnalyticsEvent): Promise<void> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return
  try {
    const rawSettings = localStorage.getItem('leanday.settings')
    const settings = rawSettings ? JSON.parse(rawSettings) as { shareDiagnostics?: boolean } : null
    if (!settings?.shareDiagnostics) return
    const base = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
    await fetch(`${base}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
      keepalive: true,
    })
  } catch {
    // Diagnostics must never interrupt logging or core product actions.
  }
}
