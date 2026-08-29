import { Capacitor, registerPlugin } from '@capacitor/core'
import type { HealthSnapshot } from './types.ts'

interface NativeHealthResult {
  available: boolean
}

interface LeanDayHealthPlugin {
  isAvailable(): Promise<NativeHealthResult>
  requestAuthorization(): Promise<{ authorized: boolean }>
  readToday(): Promise<HealthSnapshot>
}

const NativeHealth = registerPlugin<LeanDayHealthPlugin>('LeanDayHealth')

export type HealthSyncResult =
  | { status: 'unavailable' }
  | { status: 'denied' }
  | { status: 'synced'; snapshot: HealthSnapshot }

export async function syncTodayHealth(): Promise<HealthSyncResult> {
  if (Capacitor.getPlatform() !== 'ios') return { status: 'unavailable' }
  const availability = await NativeHealth.isAvailable()
  if (!availability.available) return { status: 'unavailable' }
  const permission = await NativeHealth.requestAuthorization()
  if (!permission.authorized) return { status: 'denied' }
  const snapshot = normalizeHealthSnapshot(await NativeHealth.readToday())
  return { status: 'synced', snapshot }
}

export function normalizeHealthSnapshot(value: Partial<HealthSnapshot>): HealthSnapshot {
  return {
    steps: positiveInteger(value.steps),
    activeEnergyKcal: positiveInteger(value.activeEnergyKcal),
    workoutMinutes: positiveInteger(value.workoutMinutes),
    syncedAt: validIso(value.syncedAt) ? value.syncedAt! : new Date().toISOString(),
  }
}

function positiveInteger(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : 0
}

function validIso(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(new Date(value).getTime())
}
