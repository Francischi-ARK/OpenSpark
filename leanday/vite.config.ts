import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-expect-error Runtime-only server module shared with the serverless endpoint.
import { errorResponse, recognizeImage } from './server/recognize.mjs'

function recognitionApi() {
  return {
    name: 'leanday-recognition-api',
    configureServer(server: { middlewares: { use: (path: string, handler: (req: NodeJS.ReadableStream & { method?: string }, res: import('node:http').ServerResponse) => void) => void } }) {
      server.middlewares.use('/api/health', (request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8')
        response.setHeader('Cache-Control', 'no-store')
        response.statusCode = request.method === 'GET' ? 200 : 405
        response.end(JSON.stringify({
          ok: request.method === 'GET',
          recognitionConfigured: Boolean(process.env.OPENAI_API_KEY),
        }))
      })
      server.middlewares.use('/api/recognize', async (request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8')
        response.setHeader('Cache-Control', 'no-store')
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.end(JSON.stringify({ error: { code: 'method_not_allowed', message: '仅支持 POST。' } }))
          return
        }

        try {
          const chunks: Buffer[] = []
          for await (const chunk of request) chunks.push(Buffer.from(chunk))
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          response.end(JSON.stringify(await recognizeImage(body)))
        } catch (error) {
          const result = errorResponse(error)
          response.statusCode = result.status
          response.end(JSON.stringify(result.body))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), recognitionApi()],
})
