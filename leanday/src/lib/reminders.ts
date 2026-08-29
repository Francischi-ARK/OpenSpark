import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { AppSettings, DailyReminder } from './types'

const WATER_ID = 1101
const WEIGHT_ID = 1102
const COACH_ID = 1103

export async function syncReminders(settings: AppSettings): Promise<'scheduled' | 'saved' | 'denied'> {
  if (!Capacitor.isNativePlatform()) return 'saved'

  await LocalNotifications.cancel({
    notifications: [{ id: WATER_ID }, { id: WEIGHT_ID }, { id: COACH_ID }],
  })
  const enabled = [settings.waterReminder, settings.weightReminder, settings.coachReminder]
    .some((item) => item.enabled)
  if (!enabled) return 'scheduled'

  let permission = await LocalNotifications.checkPermissions()
  if (permission.display !== 'granted') permission = await LocalNotifications.requestPermissions()
  if (permission.display !== 'granted') return 'denied'

  const notifications = []
  if (settings.waterReminder.enabled) {
    notifications.push(notification(
      WATER_ID,
      '记得喝水',
      '补充一杯水，让今天的饮水进度继续向前。',
      settings.waterReminder,
    ))
  }
  if (settings.weightReminder.enabled) {
    notifications.push(notification(
      WEIGHT_ID,
      '记录今日体重',
      '同一时间记录更有参考价值，关注趋势而不是单日波动。',
      settings.weightReminder,
    ))
  }
  if (settings.coachReminder.enabled) {
    notifications.push(notification(
      COACH_ID,
      '用 30 秒收尾今天',
      '看看饮食、饮水是否漏记，再决定下一顿；不需要追求完美。',
      settings.coachReminder,
    ))
  }
  await LocalNotifications.schedule({ notifications })
  return 'scheduled'
}

function notification(id: number, title: string, body: string, reminder: DailyReminder) {
  const [hour, minute] = reminder.time.split(':').map(Number)
  return {
    id,
    title,
    body,
    schedule: { on: { hour, minute } },
  }
}
