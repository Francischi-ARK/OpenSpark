import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { trackEvent } from '../lib/analytics'
import { CHINESE_FOOD_DB } from '../lib/foodDb'
import { prepareFoodImage, type PreparedImage } from '../lib/image'
import { isNativeCameraAvailable, takeNativeFoodPhoto } from '../lib/nativeCamera'
import {
  applyClarifyingOption,
  RecognitionRequestError,
  updateDraftLine,
  type RecognitionDraft,
  uid,
} from '../lib/recognize'
import { updateRecognitionMetric } from '../lib/recognitionMetrics'
import {
  MEAL_LABELS,
  todayKey,
  type ExerciseLog,
  type FoodItem,
  type MealPreset,
  type MealType,
  type WaterLog,
} from '../lib/types'
import { useApp } from '../state/useApp'

export function FoodScreen() {
  const {
    recordDay: day,
    recordDate,
    setRecordDate,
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
    settings,
    addSavedMeal,
    updateSavedMeal,
    removeSavedMeal,
    remaining,
    recentFoods,
  } = useApp()
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const photosInputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<RecognitionDraft | null>(null)
  const [saved, setSaved] = useState<FoodItem | null>(null)
  const [manualName, setManualName] = useState('')
  const [manualKcal, setManualKcal] = useState('300')
  const [error, setError] = useState('')
  const [editingFood, setEditingFood] = useState<FoodItem | null>(null)
  const [editingPreset, setEditingPreset] = useState<MealPreset | null>(null)
  const [meal, setMeal] = useState<MealType>('lunch')
  const [waterAmount, setWaterAmount] = useState('300')
  const [editingWater, setEditingWater] = useState<WaterLog | null>(null)
  const [exerciseName, setExerciseName] = useState('快走')
  const [exerciseMinutes, setExerciseMinutes] = useState('30')
  const [exerciseKcal, setExerciseKcal] = useState('150')
  const [editingExercise, setEditingExercise] = useState<ExerciseLog | null>(null)
  const [retryPhoto, setRetryPhoto] = useState<(PreparedImage & { attemptId: string }) | null>(null)
  const isToday = recordDate === todayKey()
  const [view, setView] = useState<'add' | 'day'>(isToday ? 'add' : 'day')

  const runRecognition = async (photo: PreparedImage, attemptId: string) => {
    setError('')
    setSaved(null)
    setBusy(true)
    setRetryPhoto({ ...photo, attemptId })
    try {
      const next = await analyzePhoto(photo.dataUrl)
      setDraft(next)
      trackEvent('photo_recognized', {
        source: next.source,
        durationMs: next.recognitionMs,
      })
      updateRecognitionMetric(attemptId, {
        status: 'recognized',
        source: next.source,
        recognitionMs: next.recognitionMs,
        originalBytes: photo.originalBytes,
        uploadBytes: photo.uploadBytes,
      })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '识别失败，请重试。'
      setError(message)
      trackEvent('photo_failed', {
        status: cause instanceof RecognitionRequestError ? cause.code : 'unknown_error',
      })
      updateRecognitionMetric(attemptId, {
        status: 'failed',
        originalBytes: photo.originalBytes,
        uploadBytes: photo.uploadBytes,
        errorCode: cause instanceof RecognitionRequestError ? cause.code : 'unknown_error',
      })
    } finally {
      setBusy(false)
    }
  }

  const onPick = async (file: File) => {
    try {
      trackEvent('photo_started', { native: false })
      await runRecognition(await prepareFoodImage(file), uid())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法读取照片，请重试。')
    }
  }

  const onNativePick = async (source: 'camera' | 'photos') => {
    try {
      trackEvent('photo_started', { native: true, source })
      await runRecognition(await takeNativeFoodPhoto(source), uid())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法读取照片，请重试。')
    }
  }

  return (
    <div className="screen">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="brand-mark">每日记录</div>
          <p className="sub" style={{ marginTop: 6 }}>
            {isToday ? `今日饮食预算还剩约 ${Math.max(0, remaining)} kcal（估算）。` : '补记或整理这一天的饮食、饮水和运动。'}
          </p>
        </div>
        {!isToday && <span className="chip">历史</span>}
      </div>

      <div className="panel record-date-panel" style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="record-date">记录日期</label>
          <div className="date-row">
            <input
              id="record-date"
              type="date"
              max={todayKey()}
              value={recordDate}
              onChange={(event) => {
                const nextDate = event.target.value || todayKey()
                setRecordDate(nextDate)
                setView(nextDate === todayKey() ? 'add' : 'day')
              }}
            />
            {!isToday && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setRecordDate(todayKey())
                  setView('add')
                }}
              >
                回到今天
              </button>
            )}
          </div>
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="record-meal">本次记在哪一餐</label>
          <select id="record-meal" value={meal} onChange={(event) => setMeal(event.target.value as MealType)}>
            {(Object.keys(MEAL_LABELS) as MealType[]).map((key) => (
              <option key={key} value={key}>{MEAL_LABELS[key]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="seg section-tabs record-tabs" style={{ marginTop: 14 }} aria-label="记录页面分类">
        <button type="button" className={view === 'add' ? 'active' : ''} onClick={() => setView('add')}>
          记一笔
        </button>
        <button
          type="button"
          className={view === 'day' ? 'active' : ''}
          onClick={() => {
            setView('day')
            if (!isToday) trackEvent('history_opened', { surface: 'food_tab' })
          }}
        >
          当日清单 · {day.foods.length + day.water.length + day.exercises.length}
        </button>
      </div>

      {view === 'add' && (
        <div className="record-pane">

      {recentFoods.length > 0 && !draft && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="eyebrow">再吃一次</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {recentFoods.slice(0, 6).map((f) => (
              <button
                key={f.id}
                type="button"
                className="option-chip"
                onClick={() => {
                  reeatFood(f, recordDate, meal)
                  setSaved(f)
                }}
              >
                {f.name}
                <span className="hint"> · {f.kcal}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {settings.savedMeals.length > 0 && !draft && (
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="eyebrow">我的常用餐</div>
          <div className="quick-meals">
            {settings.savedMeals.map((preset) => (
              <div className="preset-row" key={preset.id}>
                <button
                  type="button"
                  className="quick-meal"
                  onClick={() => {
                    addManualFood(preset.name, preset.kcal, recordDate, preset.meal)
                    setSaved({
                      id: preset.id,
                      name: preset.name,
                      kcal: preset.kcal,
                      proteinG: 0,
                      carbsG: 0,
                      fatG: 0,
                      portion: '常用餐',
                      confidence: 1,
                      loggedAt: new Date().toISOString(),
                      meal: preset.meal,
                    })
                  }}
                >
                  <span>{preset.name}</span>
                  <span className="hint">{MEAL_LABELS[preset.meal]} · {preset.kcal} kcal</span>
                </button>
                <div className="preset-actions">
                  <button type="button" className="hint" onClick={() => setEditingPreset(preset)}>修改</button>
                  <button type="button" className="hint danger" onClick={() => removeSavedMeal(preset.id)}>删除</button>
                </div>
                {editingPreset?.id === preset.id && (
                  <div className="food-editor preset-editor">
                    <div className="field">
                      <label htmlFor={`preset-name-${preset.id}`}>名称</label>
                      <input
                        id={`preset-name-${preset.id}`}
                        value={editingPreset.name}
                        onChange={(event) => setEditingPreset({ ...editingPreset, name: event.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`preset-kcal-${preset.id}`}>热量（kcal）</label>
                      <input
                        id={`preset-kcal-${preset.id}`}
                        type="number"
                        min="0"
                        value={editingPreset.kcal}
                        onChange={(event) => setEditingPreset({ ...editingPreset, kcal: Number(event.target.value) || 0 })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`preset-meal-${preset.id}`}>默认餐次</label>
                      <select
                        id={`preset-meal-${preset.id}`}
                        value={editingPreset.meal}
                        onChange={(event) => setEditingPreset({ ...editingPreset, meal: event.target.value as MealType })}
                      >
                        {(Object.keys(MEAL_LABELS) as MealType[]).map((key) => (
                          <option key={key} value={key}>{MEAL_LABELS[key]}</option>
                        ))}
                      </select>
                    </div>
                    <div className="editor-actions">
                      <button type="button" className="btn btn-ghost" onClick={() => setEditingPreset(null)}>取消</button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          updateSavedMeal(editingPreset)
                          setEditingPreset(null)
                        }}
                      >
                        保存
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="panel capture-panel" style={{ marginTop: 14, textAlign: 'center', padding: 22 }}>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onPick(f)
            e.target.value = ''
          }}
        />
        <input
          ref={photosInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onPick(f)
            e.target.value = ''
          }}
        />
        <div className="photo-actions">
          <motion.button
            type="button"
            className="btn btn-primary btn-block"
            disabled={busy}
            onClick={() => {
              if (isNativeCameraAvailable()) void onNativePick('camera')
              else cameraInputRef.current?.click()
            }}
            whileTap={{ scale: 0.98 }}
          >
            {busy ? '识别中…' : '拍一张'}
          </motion.button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            disabled={busy}
            onClick={() => {
              if (isNativeCameraAvailable()) void onNativePick('photos')
              else photosInputRef.current?.click()
            }}
          >
            从相册选择
          </button>
        </div>
        <p className="hint" style={{ marginTop: 10 }}>
          照片仅用于本次分析，不长期保存到服务端。结果需要你确认。
        </p>
        {error && (
          <div className="recognition-error">
            <p>{error}</p>
            {retryPhoto && (
              <button
                type="button"
                className="btn btn-ghost btn-block"
                disabled={busy}
                onClick={() => void runRecognition(retryPhoto, retryPhoto.attemptId)}
              >
                重新识别这张照片
              </button>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>
        {draft && (
          <motion.div
            className="panel"
            style={{ marginTop: 14 }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div className="eyebrow">确认后再记账</div>
            {draft.imageDataUrl && (
              <img
                src={draft.imageDataUrl}
                alt=""
                style={{
                  width: '100%',
                  maxHeight: 180,
                  objectFit: 'cover',
                  borderRadius: 16,
                  marginTop: 10,
                }}
              />
            )}
            <h2 style={{ marginTop: 12, fontSize: '1.25rem' }}>{draft.displayName}</h2>
            <p className="stat-num" style={{ fontSize: '1.5rem', marginTop: 6 }}>
              估算 {draft.kcalMin}–{draft.kcalMax} kcal
            </p>
            <p className="hint" style={{ marginTop: 4 }}>
              {draft.source === 'openai' ? `AI 识别 · ${draft.model}` : '演示识别 · API 未配置或不可用'}
              {' · '}{(draft.recognitionMs / 1000).toFixed(1)} 秒 · 置信度 {Math.round(draft.confidence * 100)}% · 记账使用中值 {draft.kcalMid} kcal
            </p>

            <div className="recognized-lines">
              {draft.lines.map((line, index) => (
                <div className="recognized-line" key={`${line.dbId}-${index}`}>
                  <label>
                    菜名
                    <select
                      value={line.dbId}
                      onChange={(event) =>
                        setDraft(updateDraftLine(draft, index, { dbId: event.target.value }))
                      }
                    >
                      {CHINESE_FOOD_DB.map((food) => (
                        <option key={food.id} value={food.id}>{food.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    估算分量
                    <span className="gram-input">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="10"
                        max="1500"
                        step="10"
                        value={line.estimatedGrams}
                        onChange={(event) =>
                          setDraft(updateDraftLine(draft, index, {
                            estimatedGrams: Number(event.target.value) || 10,
                          }))
                        }
                      />
                      <span>g</span>
                    </span>
                  </label>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 14 }}>
              <div style={{ fontWeight: 700 }}>{draft.question.prompt}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                {draft.question.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`option-chip block ${draft.selectedOptionId === opt.id ? 'selected' : ''}`}
                    onClick={() => setDraft(applyClarifyingOption(draft, opt.id))}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (retryPhoto) updateRecognitionMetric(retryPhoto.attemptId, { status: 'cancelled' })
                  setDraft(null)
                }}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={() => {
                  const food = confirmFood(draft, recordDate, meal)
                  if (retryPhoto) {
                    updateRecognitionMetric(retryPhoto.attemptId, {
                      status: 'confirmed',
                      wasCorrected: draft.wasEdited,
                    })
                  }
                  setSaved(food)
                  setDraft(null)
                  setRetryPhoto(null)
                }}
              >
                确认记入{isToday ? '今天' : recordDate}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {saved && !draft && (
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="eyebrow">已记入</div>
          <p style={{ fontWeight: 700, marginTop: 8 }}>
            {saved.name} · {saved.kcal} kcal
            {saved.kcalMin != null && saved.kcalMax != null && (
              <span className="hint">（区间 {saved.kcalMin}–{saved.kcalMax}）</span>
            )}
            {saved.recognitionSource && (
              <span className="hint"> · {saved.recognitionSource === 'openai' ? 'AI 识别' : saved.recognitionSource === 'demo' ? '演示识别' : '手动'}</span>
            )}
          </p>
        </div>
      )}

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="eyebrow">手动补记</div>
        <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
          <div className="field">
            <label htmlFor="manual-food-name">食物名</label>
            <input id="manual-food-name" value={manualName} onChange={(e) => setManualName(e.target.value)} placeholder="例如：拿铁" />
          </div>
          <div className="field">
            <label htmlFor="manual-food-kcal">热量</label>
            <input id="manual-food-kcal" type="number" value={manualKcal} onChange={(e) => setManualKcal(e.target.value)} />
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() => {
              if (!manualName.trim()) return
              addManualFood(manualName.trim(), Number(manualKcal) || 0, recordDate, meal)
              setManualName('')
            }}
          >
            添加
          </button>
        </div>
      </div>

        </div>
      )}

      {view === 'day' && (
        <div className="record-pane">

      <div style={{ marginTop: 18 }}>
        <div className="row">
          <div className="eyebrow">{isToday ? '今日清单' : `${recordDate} 清单`}</div>
          <div className="hint">{day.foods.length} 项</div>
        </div>
        <div className="list" style={{ marginTop: 10 }}>
          {day.foods.length === 0 && <p className="hint">还没有记录，先拍一顿或点「再吃一次」。</p>}
          {day.foods.map((f) => (
            <div key={f.id} className="food-row-wrap">
            <div className="food-row">
              {f.imageDataUrl ? (
                <img className="food-thumb" src={f.imageDataUrl} alt="" />
              ) : (
                <div className="food-thumb" />
              )}
              <div>
                <div style={{ fontWeight: 700 }}>{f.name}</div>
                <div className="hint">{MEAL_LABELS[f.meal ?? 'lunch']} · {f.portion}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800 }}>{f.kcal}</div>
                <div className="food-actions">
                  <button type="button" className="hint" onClick={() => setEditingFood(f)}>修改</button>
                  <button type="button" className="hint" onClick={() => addSavedMeal(f)}>设为常用</button>
                  <button
                    type="button"
                    className="hint"
                    style={{ color: 'var(--coral)' }}
                    onClick={() => removeFood(f.id, recordDate)}
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
            {editingFood?.id === f.id && (
              <div className="food-editor">
                <div className="field">
                  <label htmlFor={`food-name-${f.id}`}>名称</label>
                  <input
                    id={`food-name-${f.id}`}
                    value={editingFood.name}
                    onChange={(event) => setEditingFood({ ...editingFood, name: event.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`food-kcal-${f.id}`}>热量（kcal）</label>
                  <input
                    id={`food-kcal-${f.id}`}
                    type="number"
                    min="0"
                    value={editingFood.kcal}
                    onChange={(event) => setEditingFood({
                      ...editingFood,
                      kcal: Math.max(0, Number(event.target.value) || 0),
                      kcalMin: Math.max(0, Number(event.target.value) || 0),
                      kcalMax: Math.max(0, Number(event.target.value) || 0),
                      wasCorrected: true,
                    })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`food-meal-${f.id}`}>餐次</label>
                  <select
                    id={`food-meal-${f.id}`}
                    value={editingFood.meal ?? 'lunch'}
                    onChange={(event) => setEditingFood({ ...editingFood, meal: event.target.value as MealType })}
                  >
                    {(Object.keys(MEAL_LABELS) as MealType[]).map((key) => (
                      <option key={key} value={key}>{MEAL_LABELS[key]}</option>
                    ))}
                  </select>
                </div>
                <div className="editor-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setEditingFood(null)}>取消</button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      updateFood(editingFood, recordDate)
                      setEditingFood(null)
                    }}
                  >
                    保存修改
                  </button>
                </div>
              </div>
            )}
            </div>
          ))}
        </div>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <div className="row">
          <div className="eyebrow">饮水</div>
          <strong>{day.water.reduce((sum, item) => sum + item.ml, 0)} ml</strong>
        </div>
        <div className="quick-grid" style={{ marginTop: 12 }}>
          {settings.quickWaterMl.map((amount) => (
            <button key={amount} type="button" className="quick-btn" onClick={() => addWater(amount, recordDate)}>
              +{amount}ml
            </button>
          ))}
        </div>
        <div className="inline-add" style={{ marginTop: 10 }}>
          <div className="field">
            <label htmlFor="custom-water">自定义毫升</label>
            <input
              id="custom-water"
              type="number"
              min="50"
              max="2000"
              step="50"
              value={waterAmount}
              onChange={(event) => setWaterAmount(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => addWater(Math.min(2000, Math.max(50, Number(waterAmount) || 300)), recordDate)}
          >
            添加
          </button>
        </div>
        {day.water.length > 0 && (
          <div className="compact-list">
            {day.water.map((item) => (
              <div className="editable-log" key={item.id}>
                <div className="row">
                  <span>{item.ml} ml</span>
                  <div className="log-actions">
                    <button type="button" className="hint" onClick={() => setEditingWater(item)}>修改</button>
                    <button type="button" className="hint danger" onClick={() => removeWater(item.id, recordDate)}>删除</button>
                  </div>
                </div>
                {editingWater?.id === item.id && (
                  <div className="inline-add">
                    <div className="field">
                      <label htmlFor={`water-${item.id}`}>毫升</label>
                      <input
                        id={`water-${item.id}`}
                        type="number"
                        min="50"
                        max="2000"
                        value={editingWater.ml}
                        onChange={(event) => setEditingWater({
                          ...editingWater,
                          ml: Math.min(2000, Math.max(50, Number(event.target.value) || 50)),
                        })}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        updateWater(editingWater, recordDate)
                        setEditingWater(null)
                      }}
                    >
                      保存
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="eyebrow">运动</div>
        <div className="exercise-form">
          <div className="field">
            <label htmlFor="exercise-name">项目</label>
            <input id="exercise-name" value={exerciseName} onChange={(event) => setExerciseName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="exercise-minutes">分钟</label>
            <input id="exercise-minutes" type="number" min="1" value={exerciseMinutes} onChange={(event) => setExerciseMinutes(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="exercise-kcal">消耗 kcal</label>
            <input id="exercise-kcal" type="number" min="1" value={exerciseKcal} onChange={(event) => setExerciseKcal(event.target.value)} />
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() => {
              if (!exerciseName.trim()) return
              addExercise(
                exerciseName.trim(),
                Math.max(1, Number(exerciseMinutes) || 1),
                Math.max(1, Number(exerciseKcal) || 1),
                recordDate,
              )
            }}
          >
            添加运动
          </button>
        </div>
        {day.exercises.length > 0 && (
          <div className="compact-list">
            {day.exercises.map((item) => (
              <div className="editable-log" key={item.id}>
                <div className="row">
                  <div>
                    <strong>{item.name}</strong>
                    <div className="hint">{item.minutes} 分钟 · {item.kcal} kcal</div>
                  </div>
                  <div className="log-actions">
                    <button type="button" className="hint" onClick={() => setEditingExercise(item)}>修改</button>
                    <button type="button" className="hint danger" onClick={() => removeExercise(item.id, recordDate)}>删除</button>
                  </div>
                </div>
                {editingExercise?.id === item.id && (
                  <div className="food-editor log-editor">
                    <div className="field">
                      <label htmlFor={`exercise-edit-name-${item.id}`}>项目</label>
                      <input
                        id={`exercise-edit-name-${item.id}`}
                        value={editingExercise.name}
                        onChange={(event) => setEditingExercise({ ...editingExercise, name: event.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`exercise-edit-minutes-${item.id}`}>分钟</label>
                      <input
                        id={`exercise-edit-minutes-${item.id}`}
                        type="number"
                        min="1"
                        value={editingExercise.minutes}
                        onChange={(event) => setEditingExercise({ ...editingExercise, minutes: Number(event.target.value) || 1 })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`exercise-edit-kcal-${item.id}`}>消耗 kcal</label>
                      <input
                        id={`exercise-edit-kcal-${item.id}`}
                        type="number"
                        min="1"
                        value={editingExercise.kcal}
                        onChange={(event) => setEditingExercise({ ...editingExercise, kcal: Number(event.target.value) || 1 })}
                      />
                    </div>
                    <div className="editor-actions">
                      <button type="button" className="btn btn-ghost" onClick={() => setEditingExercise(null)}>取消</button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          updateExercise(editingExercise, recordDate)
                          setEditingExercise(null)
                        }}
                      >
                        保存
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
        </div>
      )}
    </div>
  )
}
