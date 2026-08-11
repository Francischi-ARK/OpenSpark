import type { JourneyProgress } from './journey'
import { emptyJourney } from './journey'

const KEY = 'leanday.journey'

export function loadJourney(): JourneyProgress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyJourney()
    return { ...emptyJourney(), ...(JSON.parse(raw) as Partial<JourneyProgress>) }
  } catch {
    return emptyJourney()
  }
}

export function saveJourney(progress: JourneyProgress) {
  localStorage.setItem(KEY, JSON.stringify(progress))
}
