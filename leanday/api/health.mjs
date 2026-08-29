function applyCors(request, response) {
  const origin = request.headers.origin
  const allowed = (process.env.LEANDAY_ALLOWED_ORIGINS || 'capacitor://localhost')
    .split(',')
    .map((value) => value.trim())
  if (origin && allowed.includes(origin)) response.setHeader('Access-Control-Allow-Origin', origin)
  response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  response.setHeader('Vary', 'Origin')
}

export default function handler(request, response) {
  applyCors(request, response)
  if (request.method === 'OPTIONS') return response.status(204).end()
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ ok: false })
  }
  response.setHeader('Cache-Control', 'no-store')
  return response.status(200).json({
    ok: true,
    recognitionConfigured: Boolean(process.env.OPENAI_API_KEY),
  })
}
