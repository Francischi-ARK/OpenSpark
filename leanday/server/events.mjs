const EVENT_NAMES = new Set([
  'app_opened',
  'onboarding_completed',
  'photo_started',
  'photo_recognized',
  'photo_confirmed',
  'photo_failed',
  'manual_food_added',
  'quick_food_added',
  'water_added',
  'weight_added',
  'history_opened',
  'plan_suggestion_applied',
  'reminders_saved',
  'health_sync_started',
  'health_sync_completed',
  'health_sync_failed',
  'app_error',
])

const PROPERTY_NAMES = new Set([
  'source', 'status', 'surface', 'meal', 'native', 'corrected', 'count', 'durationMs',
])

export function parseDiagnosticEvent(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new DiagnosticEventError('invalid_event', '诊断事件格式无效。')
  }
  if (typeof body.name !== 'string' || !EVENT_NAMES.has(body.name)) {
    throw new DiagnosticEventError('invalid_event_name', '诊断事件名称无效。')
  }
  const occurredAt = typeof body.occurredAt === 'string' && Number.isFinite(Date.parse(body.occurredAt))
    ? body.occurredAt
    : new Date().toISOString()
  const properties = {}
  if (body.properties && typeof body.properties === 'object' && !Array.isArray(body.properties)) {
    for (const [key, value] of Object.entries(body.properties)) {
      if (!PROPERTY_NAMES.has(key)) continue
      if (typeof value === 'boolean') properties[key] = value
      if (typeof value === 'number' && Number.isFinite(value)) properties[key] = Math.round(value)
      if (typeof value === 'string') properties[key] = value.slice(0, 40)
    }
  }
  return { name: body.name, occurredAt, properties }
}

export class DiagnosticEventError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
