import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeHealthSnapshot } from '../src/lib/healthkit.ts'
import { sumCreditableExerciseKcal } from '../src/lib/types.ts'

test('HealthKit snapshots normalize invalid and negative values', () => {
  const result = normalizeHealthSnapshot({
    steps: -10,
    activeEnergyKcal: 321.6,
    workoutMinutes: Number.NaN,
    syncedAt: 'bad-date',
  })
  assert.equal(result.steps, 0)
  assert.equal(result.activeEnergyKcal, 322)
  assert.equal(result.workoutMinutes, 0)
  assert.equal(Number.isFinite(Date.parse(result.syncedAt)), true)
})

test('imported HealthKit exercise is never credited toward food budget', () => {
  const exercises = [
    { id: 'manual', name: '快走', kcal: 100, minutes: 20, source: 'manual', loggedAt: '2026-07-15T00:00:00Z' },
    { id: 'health', name: 'Apple 健康', kcal: 500, minutes: 60, source: 'healthkit', loggedAt: '2026-07-15T00:00:00Z' },
  ]
  assert.equal(sumCreditableExerciseKcal(exercises), 100)
})
