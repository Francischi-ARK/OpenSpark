import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  buildPlan,
  dietRemaining,
  EXERCISE_CREDIT_RATIO,
  type UserProfile,
} from '../lib/calories'
import { clearAnalyticsEvents, trackEvent } from '../lib/analytics'
import { syncTodayHealth } from '../lib/healthkit'
import {
  cloneFood,
  confirmDraftToFood,
  createManualFood,
  recognizeFoodFromImage,
  type RecognitionDraft,
  uid,
} from '../lib/recognize'
import {
  createBackup,
  clearStoredPhotoThumbnails,
  getOrCreateToday,
  loadDays,
  loadOnboarded,
  loadProfile,
  loadSettings,
  loadWeights,
  parseBackup,
  resetAll,
  restoreBackup,
  saveDays,
  saveOnboarded,
  saveProfile,
  saveSettings,
  saveWeights,
} from '../lib/storage'
import { clearRecognitionMetrics } from '../lib/recognitionMetrics'
import { syncReminders } from '../lib/reminders'
import type {
  AppSettings,
  DayLog,
  ExerciseLog,
  FoodItem,
  MealPreset,
  MealType,
  WaterLog,
  WeightLog,
} from '../lib/types'
import {
  dateKeysForWeek,
  emptyDay,
  sumExerciseKcal,
  sumCreditableExerciseKcal,
  sumFoodKcal,
  sumWater,
  todayKey,
} from '../lib/types'
import { buildTonightSuggestion, sumProtein } from '../lib/tonight'
import { AppContext } from './useApp'

export type Tab = 'today' | 'food' | 'plan' | 'me'

export interface WeeklyStats {
  budget: number
  eaten: number
  remaining: number
  todayDelta: number
}

export interface FrequentFood {
  food: FoodItem
  count: number
}

export interface AppContextValue {
  onboarded: boolean
  profile: UserProfile | null
  completeOnboarding: (profile: UserProfile) => void
  updateProfile: (profile: UserProfile) => void
  day: DayLog
  recordDate: string
  recordDay: DayLog
  setRecordDate: (date: string) => void
  days: Record<string, DayLog>
  plan: ReturnType<typeof buildPlan> | null
  eaten: number
  burned: number
  exerciseCredit: number
  waterMl: number
  remaining: number
  weekly: WeeklyStats | null
  proteinEaten: number
  tonight: ReturnType<typeof buildTonightSuggestion> | null
  recentFoods: FoodItem[]
  frequentFoods: FrequentFood[]
  weights: WeightLog[]
  settings: AppSettings
  tab: Tab
  setTab: (t: Tab) => void
  analyzePhoto: (imageDataUrl: string) => Promise<RecognitionDraft>
  confirmFood: (draft: RecognitionDraft, date?: string, meal?: MealType) => FoodItem
  addManualFood: (name: string, kcal: number, date?: string, meal?: MealType) => void
  reeatFood: (food: FoodItem, date?: string, meal?: MealType) => void
  updateFood: (food: FoodItem, date?: string) => void
  removeFood: (id: string, date?: string) => void
  addWater: (ml: number, date?: string) => void
  updateWater: (water: WaterLog, date?: string) => void
  removeWater: (id: string, date?: string) => void
  addExercise: (name: string, minutes: number, kcal: number, date?: string) => void
  updateExercise: (exercise: ExerciseLog, date?: string) => void
  removeExercise: (id: string, date?: string) => void
  copyFoods: (fromDate: string, toDate?: string) => number
  addWeight: (kg: number) => void
  addSavedMeal: (food: FoodItem) => void
  updateSavedMeal: (meal: MealPreset) => void
  removeSavedMeal: (id: string) => void
  updateSettings: (settings: AppSettings) => Promise<'scheduled' | 'saved' | 'denied'>
  applyBudgetSuggestion: (deltaKcal: -100 | 100) => void
  syncHealth: () => Promise<'synced' | 'unavailable' | 'denied' | 'failed'>
  clearPhotoThumbnails: () => number
  clearDiagnostics: () => void
  exportBackup: () => string
  importBackup: (raw: string) => Promise<void>
  resetDemo: () => void
}

function upsertDay(days: Record<string, DayLog>, day: DayLog): Record<string, DayLog> {
  return { ...days, [day.date]: day }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [onboarded, setOnboarded] = useState(() => loadOnboarded())
  const [profile, setProfile] = useState<UserProfile | null>(() => loadProfile())
  const [days, setDays] = useState<Record<string, DayLog>>(() => loadDays())
  const [weights, setWeights] = useState<WeightLog[]>(() => loadWeights())
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [recordDate, setRecordDate] = useState(() => todayKey())
  const [tab, setTab] = useState<Tab>('today')

  const day = useMemo(() => getOrCreateToday(days), [days])
  const recordDay = useMemo(() => days[recordDate] ?? emptyDay(recordDate), [days, recordDate])
  const plan = useMemo(
    () => (profile ? buildPlan(profile, settings.budgetAdjustmentKcal) : null),
    [profile, settings.budgetAdjustmentKcal],
  )
  const eaten = sumFoodKcal(day.foods)
  const burned = sumExerciseKcal(day.exercises)
  const creditableExercise = sumCreditableExerciseKcal(day.exercises)
  const exerciseCredit = Math.round(creditableExercise * EXERCISE_CREDIT_RATIO)
  const waterMl = sumWater(day.water)
  const remaining = plan ? dietRemaining(plan.calorieBudget, eaten, creditableExercise) : 0
  const proteinEaten = sumProtein(day.foods)
  const tonight = plan ? buildTonightSuggestion(plan, remaining, proteinEaten) : null

  const weekly = useMemo<WeeklyStats | null>(() => {
    if (!plan) return null
    const keys = dateKeysForWeek()
    const weekEaten = keys.reduce((s, k) => s + sumFoodKcal(days[k]?.foods ?? []), 0)
    const todayDelta = eaten - plan.calorieBudget
    return {
      budget: plan.weeklyBudget,
      eaten: weekEaten,
      remaining: plan.weeklyBudget - weekEaten,
      todayDelta,
    }
  }, [plan, days, eaten])

  const recentFoods = useMemo(() => {
    const all = Object.values(days)
      .flatMap((d) => d.foods)
      .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))
    const seen = new Set<string>()
    const unique: FoodItem[] = []
    for (const f of all) {
      const key = `${f.name}|${f.kcal}`
      if (seen.has(key)) continue
      seen.add(key)
      unique.push(f)
      if (unique.length >= 8) break
    }
    return unique
  }, [days])

  const frequentFoods = useMemo<FrequentFood[]>(() => {
    const counts = new Map<string, FrequentFood>()
    for (const food of Object.values(days).flatMap((value) => value.foods)) {
      const key = `${food.name}|${food.kcal}`
      const current = counts.get(key)
      counts.set(key, { food, count: (current?.count ?? 0) + 1 })
    }
    return [...counts.values()]
      .filter((item) => item.count >= 2)
      .sort((a, b) => b.count - a.count || b.food.loggedAt.localeCompare(a.food.loggedAt))
      .slice(0, 6)
  }, [days])

  const updateDay = useCallback((date: string, change: (current: DayLog) => DayLog) => {
    setDays((prev) => {
      const next = change(prev[date] ?? emptyDay(date))
      const merged = upsertDay(prev, next)
      saveDays(merged)
      return merged
    })
  }, [])

  const completeOnboarding = useCallback((p: UserProfile) => {
    setProfile(p)
    saveProfile(p)
    setOnboarded(true)
    saveOnboarded(true)
    const w: WeightLog = { id: uid(), kg: p.weightKg, loggedAt: new Date().toISOString() }
    const ws = [w]
    setWeights(ws)
    saveWeights(ws)
    setTab('today')
    trackEvent('onboarding_completed')
  }, [])

  const updateProfile = useCallback((p: UserProfile) => {
    setProfile(p)
    saveProfile(p)
  }, [])

  const analyzePhoto = useCallback(async (imageDataUrl: string) => {
    return recognizeFoodFromImage(imageDataUrl)
  }, [])

  const confirmFood = useCallback(
    (draft: RecognitionDraft, date = todayKey(), meal?: MealType) => {
      const food = { ...confirmDraftToFood(draft), meal }
      updateDay(date, (current) => ({ ...current, foods: [...current.foods, food] }))
      trackEvent('photo_confirmed', {
        source: draft.source,
        corrected: draft.wasEdited,
        meal: meal ?? 'unknown',
        durationMs: draft.recognitionMs,
      })
      return food
    },
    [updateDay],
  )

  const addManualFood = useCallback(
    (name: string, kcal: number, date = todayKey(), meal?: MealType) => {
      const food = { ...createManualFood({ name, kcal }), meal }
      updateDay(date, (current) => ({ ...current, foods: [...current.foods, food] }))
      trackEvent('manual_food_added', { meal: meal ?? 'unknown' })
    },
    [updateDay],
  )

  const reeatFood = useCallback(
    (food: FoodItem, date = todayKey(), meal = food.meal) => {
      const copy = { ...cloneFood(food), meal }
      updateDay(date, (current) => ({ ...current, foods: [...current.foods, copy] }))
      trackEvent('quick_food_added', { meal: meal ?? 'unknown' })
    },
    [updateDay],
  )

  const updateFood = useCallback(
    (food: FoodItem, date = recordDate) => {
      updateDay(date, (current) => ({
        ...current,
        foods: current.foods.map((item) => (item.id === food.id ? food : item)),
      }))
    },
    [recordDate, updateDay],
  )

  const removeFood = useCallback(
    (id: string, date = recordDate) => {
      updateDay(date, (current) => ({ ...current, foods: current.foods.filter((item) => item.id !== id) }))
    },
    [recordDate, updateDay],
  )

  const addWater = useCallback(
    (ml: number, date = todayKey()) => {
      updateDay(date, (current) => ({
        ...current,
        water: [...current.water, { id: uid(), ml, loggedAt: new Date().toISOString() }],
      }))
      trackEvent('water_added')
    },
    [updateDay],
  )

  const removeWater = useCallback((id: string, date = recordDate) => {
    updateDay(date, (current) => ({ ...current, water: current.water.filter((item) => item.id !== id) }))
  }, [recordDate, updateDay])

  const updateWater = useCallback((water: WaterLog, date = recordDate) => {
    updateDay(date, (current) => ({
      ...current,
      water: current.water.map((item) => item.id === water.id ? water : item),
    }))
  }, [recordDate, updateDay])

  const addExercise = useCallback(
    (name: string, minutes: number, kcal: number, date = todayKey()) => {
      const item: ExerciseLog = {
        id: uid(),
        name,
        minutes,
        kcal,
        source: 'manual',
        loggedAt: new Date().toISOString(),
      }
      updateDay(date, (current) => ({ ...current, exercises: [...current.exercises, item] }))
    },
    [updateDay],
  )

  const removeExercise = useCallback((id: string, date = recordDate) => {
    updateDay(date, (current) => ({
      ...current,
      exercises: current.exercises.filter((item) => item.id !== id),
    }))
  }, [recordDate, updateDay])

  const updateExercise = useCallback((exercise: ExerciseLog, date = recordDate) => {
    updateDay(date, (current) => ({
      ...current,
      exercises: current.exercises.map((item) => item.id === exercise.id ? exercise : item),
    }))
  }, [recordDate, updateDay])

  const copyFoods = useCallback((fromDate: string, toDate = todayKey()) => {
    const foods = days[fromDate]?.foods ?? []
    if (!foods.length) return 0
    updateDay(toDate, (current) => ({
      ...current,
      foods: [...current.foods, ...foods.map((food) => cloneFood(food))],
    }))
    return foods.length
  }, [days, updateDay])

  const addWeight = useCallback(
    (kg: number) => {
      const w: WeightLog = { id: uid(), kg, loggedAt: new Date().toISOString() }
      const next = [w, ...weights]
      setWeights(next)
      saveWeights(next)
      if (profile) {
        const p = { ...profile, weightKg: kg }
        setProfile(p)
        saveProfile(p)
      }
      trackEvent('weight_added')
    },
    [weights, profile],
  )

  const persistSettings = useCallback((next: AppSettings) => {
    setSettings(next)
    saveSettings(next)
  }, [])

  const addSavedMeal = useCallback((food: FoodItem) => {
    const nextMeal: MealPreset = {
      id: uid(),
      name: food.name,
      kcal: food.kcal,
      meal: food.meal ?? 'lunch',
    }
    const next = {
      ...settings,
      savedMeals: [nextMeal, ...settings.savedMeals.filter((item) => (
        item.name !== nextMeal.name || item.kcal !== nextMeal.kcal
      ))],
    }
    persistSettings(next)
  }, [persistSettings, settings])

  const updateSavedMeal = useCallback((meal: MealPreset) => {
    persistSettings({
      ...settings,
      savedMeals: settings.savedMeals.map((item) => item.id === meal.id ? meal : item),
    })
  }, [persistSettings, settings])

  const removeSavedMeal = useCallback((id: string) => {
    persistSettings({ ...settings, savedMeals: settings.savedMeals.filter((item) => item.id !== id) })
  }, [persistSettings, settings])

  const updateSettings = useCallback(async (next: AppSettings) => {
    persistSettings(next)
    const result = await syncReminders(next)
    trackEvent('reminders_saved', { status: result })
    return result
  }, [persistSettings])

  const applyBudgetSuggestion = useCallback((deltaKcal: -100 | 100) => {
    const next = {
      ...settings,
      budgetAdjustmentKcal: Math.min(
        300,
        Math.max(-300, settings.budgetAdjustmentKcal + deltaKcal),
      ),
    }
    persistSettings(next)
    trackEvent('plan_suggestion_applied', { status: deltaKcal > 0 ? 'increase' : 'decrease' })
  }, [persistSettings, settings])

  const syncHealth = useCallback(async () => {
    trackEvent('health_sync_started', { native: true })
    try {
      const result = await syncTodayHealth()
      if (result.status === 'synced') {
        updateDay(todayKey(), (current) => ({ ...current, health: result.snapshot }))
        trackEvent('health_sync_completed', { native: true })
        return 'synced' as const
      }
      trackEvent('health_sync_failed', { status: result.status, native: true })
      return result.status
    } catch {
      trackEvent('health_sync_failed', { status: 'failed', native: true })
      return 'failed' as const
    }
  }, [updateDay])

  const clearPhotoThumbnails = useCallback(() => {
    const removed = clearStoredPhotoThumbnails()
    setDays(loadDays())
    return removed
  }, [])

  const clearDiagnostics = useCallback(() => {
    clearAnalyticsEvents()
    clearRecognitionMetrics()
  }, [])

  const exportBackup = useCallback(() => JSON.stringify(createBackup(), null, 2), [])

  const importBackup = useCallback(async (raw: string) => {
    const backup = parseBackup(raw)
    restoreBackup(backup)
    const nextSettings = loadSettings()
    setOnboarded(backup.data.onboarded)
    setProfile(backup.data.profile)
    setDays(backup.data.days)
    setWeights(backup.data.weights)
    setSettings(nextSettings)
    setRecordDate(todayKey())
    setTab('today')
    await syncReminders(nextSettings)
  }, [])

  const resetDemo = useCallback(() => {
    resetAll()
    const defaults = loadSettings()
    setOnboarded(false)
    setProfile(null)
    setDays({})
    setWeights([])
    setSettings(defaults)
    setRecordDate(todayKey())
    setTab('today')
    void syncReminders(defaults)
  }, [])

  const value: AppContextValue = {
    onboarded,
    profile,
    completeOnboarding,
    updateProfile,
    day,
    recordDate,
    recordDay,
    setRecordDate,
    days,
    plan,
    eaten,
    burned,
    exerciseCredit,
    waterMl,
    remaining,
    weekly,
    proteinEaten,
    tonight,
    recentFoods,
    frequentFoods,
    weights,
    settings,
    tab,
    setTab,
    analyzePhoto,
    confirmFood,
    addManualFood,
    reeatFood,
    updateFood,
    removeFood,
    addWater,
    updateWater,
    removeWater,
    addExercise,
    updateExercise,
    removeExercise,
    copyFoods,
    addWeight,
    addSavedMeal,
    updateSavedMeal,
    removeSavedMeal,
    updateSettings,
    applyBudgetSuggestion,
    syncHealth,
    clearPhotoThumbnails,
    clearDiagnostics,
    exportBackup,
    importBackup,
    resetDemo,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
