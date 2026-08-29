import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluateGate } from '../eval/gate.mjs'

test('food evaluation gate passes a production-ready report', () => {
  const result = evaluateGate({
    cases: 100,
    averageRecall: 0.9,
    correctionRate: 0.25,
    errors: 3,
    latencyP50Ms: 6_500,
  })
  assert.equal(result.passed, true)
})

test('food evaluation gate fails small or low-quality reports', () => {
  const result = evaluateGate({
    cases: 20,
    averageRecall: 0.7,
    correctionRate: 0.5,
    errors: 3,
    latencyP50Ms: 9_000,
  })
  assert.equal(result.passed, false)
  assert.equal(result.checks.filter((item) => !item.passed).length, 5)
})
