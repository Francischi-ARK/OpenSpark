import { errorResponse, recognizeImage } from '../server/recognize.mjs'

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

export default async function handler(request, response) {
  applyCors(request, response)
  if (request.method === 'OPTIONS') return response.status(204).end()
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ error: { code: 'method_not_allowed', message: '仅支持 POST。' } })
  }

  try {
    const result = await recognizeImage(request.body)
    response.setHeader('Cache-Control', 'no-store')
    return response.status(200).json(result)
  } catch (error) {
    const result = errorResponse(error)
    return response.status(result.status).json(result.body)
  }
}
