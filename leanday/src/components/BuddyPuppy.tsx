import { motion } from 'framer-motion'

export type BuddyMood = 'happy' | 'ok' | 'tired'

const COPY: Record<BuddyMood, { title: string; line: string }> = {
  happy: { title: '精神满满', line: '背包很轻，想出门走走。' },
  ok: { title: '还不错', line: '今天正常赶路就好。' },
  tired: { title: '路边歇脚', line: '有点沉，但不掉队——明天照常走。' },
}

/** Lightweight travel-buddy puppy for web preview (not a full pet RPG). */
export function BuddyPuppy({
  mood,
  name = '日减狗',
}: {
  mood: BuddyMood
  name?: string
}) {
  const copy = COPY[mood]
  const earTilt = mood === 'tired' ? -12 : mood === 'happy' ? 8 : 0
  const bodyY = mood === 'tired' ? 6 : 0

  return (
    <div className="buddy-card">
      <div className="buddy-stage" aria-hidden>
        <motion.svg
          viewBox="0 0 160 140"
          width="140"
          height="122"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: bodyY }}
          transition={{ duration: 0.45 }}
        >
          <ellipse cx="80" cy="118" rx="46" ry="8" fill="rgba(15,118,110,0.12)" />
          <motion.g
            animate={{ rotate: mood === 'happy' ? [0, -2, 2, 0] : 0 }}
            transition={{ repeat: mood === 'happy' ? Infinity : 0, duration: 2.4 }}
            style={{ transformOrigin: '80px 70px' }}
          >
            {/* ears */}
            <motion.ellipse
              cx="48"
              cy="38"
              rx="14"
              ry="22"
              fill="#c4a484"
              animate={{ rotate: earTilt }}
              style={{ transformOrigin: '48px 50px' }}
            />
            <motion.ellipse
              cx="112"
              cy="38"
              rx="14"
              ry="22"
              fill="#c4a484"
              animate={{ rotate: -earTilt }}
              style={{ transformOrigin: '112px 50px' }}
            />
            <ellipse cx="48" cy="40" rx="7" ry="12" fill="#f0d2b0" />
            <ellipse cx="112" cy="40" rx="7" ry="12" fill="#f0d2b0" />
            {/* head */}
            <circle cx="80" cy="58" r="36" fill="#d9b896" />
            <ellipse cx="80" cy="70" rx="22" ry="16" fill="#f3e0c8" />
            {/* eyes */}
            {mood === 'tired' ? (
              <>
                <path d="M64 56 Q68 60 72 56" stroke="#2a2118" strokeWidth="2.5" fill="none" />
                <path d="M88 56 Q92 60 96 56" stroke="#2a2118" strokeWidth="2.5" fill="none" />
              </>
            ) : (
              <>
                <circle cx="68" cy="56" r="4" fill="#2a2118" />
                <circle cx="92" cy="56" r="4" fill="#2a2118" />
                <circle cx="69" cy="55" r="1.2" fill="#fff" />
                <circle cx="93" cy="55" r="1.2" fill="#fff" />
              </>
            )}
            {/* nose / mouth */}
            <ellipse cx="80" cy="68" rx="5" ry="3.5" fill="#2a2118" />
            <path
              d={mood === 'happy' ? 'M70 76 Q80 86 90 76' : mood === 'ok' ? 'M72 78 Q80 82 88 78' : 'M72 80 Q80 76 88 80'}
              stroke="#2a2118"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
            {/* body */}
            <ellipse cx="80" cy="104" rx="28" ry="18" fill="#d9b896" />
            {/* scarf accent */}
            <path d="M58 90 Q80 102 102 90" stroke="#0f766e" strokeWidth="5" fill="none" strokeLinecap="round" />
            {mood === 'happy' && (
              <motion.circle
                cx="118"
                cy="44"
                r="4"
                fill="#5eead4"
                animate={{ y: [0, -6, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ repeat: Infinity, duration: 1.6 }}
              />
            )}
          </motion.g>
        </motion.svg>
      </div>
      <div>
        <div className="eyebrow">{name}</div>
        <div style={{ fontWeight: 800, marginTop: 4 }}>{copy.title}</div>
        <p className="hint" style={{ marginTop: 4 }}>
          {copy.line}
        </p>
      </div>
    </div>
  )
}

export function moodFromDay(input: {
  remaining: number
  burned: number
  foodCount: number
  waterMl: number
  waterGoal: number
}): BuddyMood {
  const moved = input.burned >= 80
  const logged = input.foodCount > 0 || input.waterMl >= input.waterGoal * 0.4
  const heavy = input.remaining < -200

  if (heavy && !moved) return 'tired'
  if (moved && logged && input.remaining >= 0) return 'happy'
  if (heavy) return 'tired'
  return 'ok'
}
