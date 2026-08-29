const apiBase = String(process.env.LEANDAY_API_BASE_URL || 'http://localhost:5173').replace(/\/$/, '')

try {
  const response = await fetch(`${apiBase}/api/health`, { signal: AbortSignal.timeout(8_000) })
  const body = await response.json()
  if (!response.ok || body.ok !== true) throw new Error(`健康检查失败：HTTP ${response.status}`)
  if (body.recognitionConfigured !== true) throw new Error('服务可访问，但 OPENAI_API_KEY 尚未配置。')
  process.stdout.write(`✓ 真实识别服务已就绪：${apiBase}\n`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
