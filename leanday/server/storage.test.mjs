import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createBackup,
  loadDays,
  loadProfile,
  parseBackup,
  resetAll,
  restoreBackup,
  saveDays,
  saveOnboarded,
  saveProfile,
} from '../src/lib/storage.ts'

const memory = new Map()
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: (key) => memory.delete(key),
}

const valid = JSON.stringify({
  app: 'LeanDay',
  version: 1,
  exportedAt: '2026-07-15T00:00:00.000Z',
  data: {
    onboarded: true,
    profile: null,
    days: {
      '2026-07-15': { date: '2026-07-15', foods: [], water: [], exercises: [] },
    },
    weights: [],
    settings: {},
  },
})

test('accepts a structurally valid LeanDay backup', () => {
  const backup = parseBackup(valid)
  assert.equal(backup.data.days['2026-07-15'].date, '2026-07-15')
  assert.equal(backup.version, 2)
  assert.equal(backup.data.settings.shareDiagnostics, false)
})

test('rejects malformed or unsupported backups', () => {
  assert.throws(() => parseBackup('{bad json'), /JSON/)
  assert.throws(() => parseBackup(JSON.stringify({ app: 'LeanDay', version: 2 })), /支持/)
  assert.throws(() => parseBackup(JSON.stringify({
    app: 'LeanDay',
    version: 1,
    data: { onboarded: true, profile: null, days: [], weights: [], settings: {} },
  })), /损坏/)
  assert.throws(() => parseBackup(JSON.stringify({
    app: 'LeanDay',
    version: 1,
    data: {
      onboarded: true,
      profile: null,
      days: { '2026-07-15': { date: '2026-07-15', foods: [{ kcal: 'bad' }], water: [], exercises: [] } },
      weights: [],
      settings: {},
    },
  })), /损坏/)
})

test('restores profile and day data after a complete export roundtrip', () => {
  resetAll()
  const profile = {
    name: '测试用户',
    sex: 'female',
    age: 28,
    heightCm: 165,
    weightKg: 62,
    targetWeightKg: 56,
    activity: 'light',
    weeklyLossKg: 0.5,
  }
  saveProfile(profile)
  saveOnboarded(true)
  saveDays({ '2026-07-15': { date: '2026-07-15', foods: [], water: [], exercises: [] } })

  const backup = parseBackup(JSON.stringify(createBackup()))
  resetAll()
  restoreBackup(backup)

  assert.equal(loadProfile()?.name, '测试用户')
  assert.equal(loadDays()['2026-07-15'].date, '2026-07-15')
})
