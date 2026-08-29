import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { CHINESE_FOOD_DB } from '../src/lib/foodDb.ts'

const manifestPath = resolve(process.argv[2] || 'eval/manifest.json')
const apiBase = (process.env.LEANDAY_API_BASE_URL || 'http://localhost:5173').replace(/\/$/, '')

function mimeFor(path) {
  return ({ '.png': 'image/png', '.webp': 'image/webp' })[extname(path).toLowerCase()] || 'image/jpeg'
}

async function imageDataUrl(source) {
  if (/^https?:\/\//.test(source)) {
    const response = await fetch(source)
    if (!response.ok) throw new Error(`图片下载失败：${source}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    return `data:${response.headers.get('content-type') || 'image/jpeg'};base64,${bytes.toString('base64')}`
  }
  const path = resolve('eval', source)
  return `data:${mimeFor(path)};base64,${(await readFile(path)).toString('base64')}`
}

function percentile(values, p) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]
}

async function main() {
  const cases = JSON.parse(await readFile(manifestPath, 'utf8'))
  if (!Array.isArray(cases) || cases.length === 0) throw new Error('评测清单不能为空。')
  const knownFoods = CHINESE_FOOD_DB.map((item) => item.name)
  const results = []

  for (const item of cases) {
    const started = performance.now()
    try {
      const response = await fetch(`${apiBase}/api/recognize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: await imageDataUrl(item.image), knownFoods }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error?.message || `HTTP ${response.status}`)
      const predicted = body.items.map((food) => food.name)
      const hits = item.expected.filter((name) => predicted.includes(name)).length
      results.push({
        id: item.id,
        expected: item.expected,
        predicted,
        recall: hits / item.expected.length,
        needsCorrection:
          predicted.length !== item.expected.length || hits !== item.expected.length,
        latencyMs: Math.round(performance.now() - started),
      })
      process.stdout.write(results.at(-1).needsCorrection ? '△' : '✓')
    } catch (error) {
      results.push({
        id: item.id,
        expected: item.expected,
        predicted: [],
        recall: 0,
        needsCorrection: true,
        latencyMs: Math.round(performance.now() - started),
        error: error instanceof Error ? error.message : String(error),
      })
      process.stdout.write('×')
    }
  }

  const latencies = results.map((item) => item.latencyMs)
  const summary = {
    generatedAt: new Date().toISOString(),
    cases: results.length,
    averageRecall: results.reduce((sum, item) => sum + item.recall, 0) / results.length,
    correctionRate: results.filter((item) => item.needsCorrection).length / results.length,
    errors: results.filter((item) => item.error).length,
    latencyP50Ms: percentile(latencies, 0.5),
    latencyP95Ms: percentile(latencies, 0.95),
  }
  await mkdir('eval/results', { recursive: true })
  await writeFile('eval/results/latest.json', JSON.stringify({ summary, results }, null, 2))
  process.stdout.write(`\n${JSON.stringify(summary, null, 2)}\n`)
  if (summary.errors > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
