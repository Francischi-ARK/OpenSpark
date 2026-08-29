import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clearAnalyticsEvents,
  loadAnalyticsEvents,
  sanitizeProperties,
  trackEvent,
} from '../src/lib/analytics.ts'

const memory = new Map()
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: (key) => memory.delete(key),
}

test('analytics strips food, profile, and arbitrary properties', () => {
  assert.deepEqual(sanitizeProperties({
    source: 'camera',
    durationMs: 42.8,
    dishName: '宫保鸡丁',
    weightKg: 60,
  }), { source: 'camera', durationMs: 43 })
})

test('analytics storage is bounded and user-deletable', () => {
  clearAnalyticsEvents()
  for (let index = 0; index < 350; index += 1) trackEvent('app_opened', { count: index })
  assert.equal(loadAnalyticsEvents().length, 300)
  clearAnalyticsEvents()
  assert.equal(loadAnalyticsEvents().length, 0)
})
