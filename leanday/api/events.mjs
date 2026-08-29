import { DiagnosticEventError, parseDiagnosticEvent } from '../server/events.mjs'

function applyCors(request, response) {
  const origin = request.headers.origin
  const allowed = (process.env.LEANDAY_ALLOWED_ORIGINS || 'capacitor://localhost')
    .split(',')
    .map((value) => value.trim())
  if (origin && allowed.includes(origin)) response.setHeader('Access-Control-Allow-Origin', origin)
  response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  response.setHeader('Vary', 'Origin')
}

export default function handler(request, response) {
  applyCors(request, response)
  if (request.method === 'OPTIONS') return response.status(204).end()
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ ok: false })
  }
  try {
    const event = parseDiagnosticEvent(request.body)
    console.info('leanday_diagnostic', JSON.stringify(event))
    response.setHeader('Cache-Control', 'no-store')
    return response.status(202).json({ ok: true })
  } catch (error) {
    const known = error instanceof DiagnosticEventError
    return response.status(400).json({
      error: {
        code: known ? error.code : 'invalid_event',
        message: known ? error.message : '诊断事件格式无效。',
      },
    })
  }
}
