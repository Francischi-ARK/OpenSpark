import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const DEFAULT_THRESHOLDS = {
  minimumCases: 100,
  minimumAverageRecall: 0.85,
  maximumCorrectionRate: 0.30,
  maximumErrorRate: 0.05,
  maximumLatencyP50Ms: 8_000,
}

export function evaluateGate(summary, thresholds = DEFAULT_THRESHOLDS) {
  const errorRate = summary.cases ? summary.errors / summary.cases : 1
  const checks = [
    check('样本数', summary.cases >= thresholds.minimumCases, summary.cases, `≥ ${thresholds.minimumCases}`),
    check('平均召回率', summary.averageRecall >= thresholds.minimumAverageRecall, summary.averageRecall, `≥ ${thresholds.minimumAverageRecall}`),
    check('纠正率', summary.correctionRate <= thresholds.maximumCorrectionRate, summary.correctionRate, `≤ ${thresholds.maximumCorrectionRate}`),
    check('错误率', errorRate <= thresholds.maximumErrorRate, errorRate, `≤ ${thresholds.maximumErrorRate}`),
    check('P50 延迟', summary.latencyP50Ms <= thresholds.maximumLatencyP50Ms, summary.latencyP50Ms, `≤ ${thresholds.maximumLatencyP50Ms}ms`),
  ]
  return { passed: checks.every((item) => item.passed), errorRate, checks }
}

function check(name, passed, actual, expected) {
  return { name, passed, actual, expected }
}

async function main() {
  const resultPath = resolve(process.argv[2] || 'eval/results/latest.json')
  const result = JSON.parse(await readFile(resultPath, 'utf8'))
  const gate = evaluateGate(result.summary)
  for (const item of gate.checks) {
    process.stdout.write(`${item.passed ? '✓' : '×'} ${item.name}: ${item.actual} (${item.expected})\n`)
  }
  if (!gate.passed) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    if (error?.code === 'ENOENT') {
      console.error('尚无评测报告。请先准备至少 100 张授权餐食照片并运行 npm run eval:food。')
    } else {
      console.error(error instanceof Error ? error.message : error)
    }
    process.exitCode = 1
  })
}
