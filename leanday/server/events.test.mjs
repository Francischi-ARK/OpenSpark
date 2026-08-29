import assert from 'node:assert/strict'
import test from 'node:test'
import { parseDiagnosticEvent } from './events.mjs'

test('diagnostic events keep only allow-listed non-sensitive properties', () => {
  const event = parseDiagnosticEvent({
    name: 'photo_confirmed',
    occurredAt: '2026-07-15T00:00:00.000Z',
    properties: {
      source: 'openai',
      corrected: true,
      durationMs: 1234.4,
      dishName: '不应上传',
      weightKg: 60,
    },
  })
  assert.deepEqual(event.properties, {
    source: 'openai',
    corrected: true,
    durationMs: 1234,
  })
})

test('diagnostic events reject unknown names', () => {
  assert.throws(() => parseDiagnosticEvent({ name: 'upload_profile' }), /名称/)
})
