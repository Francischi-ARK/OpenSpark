import { motion } from 'framer-motion'
import type { JourneyView } from '../lib/journey'
import type { BuddyMood } from './BuddyPuppy'

/**
 * Season-one coastal scene: sky, sea, winding boardwalk, buddy walking
 * toward the next station. This is the visual identity of Today.
 */
export function JourneyScene({
  view,
  mood,
  buddyName,
}: {
  view: JourneyView
  mood: BuddyMood
  buddyName: string
}) {
  // Buddy x-position across the visible leg (12% → 84%)
  const x = 12 + view.legRatio * 72
  const bob = mood === 'tired' ? 0 : 2

  return (
    <div className="journey-scene">
      <svg viewBox="0 0 360 210" width="100%" role="img" aria-label="旅途进度">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffe8cf" />
            <stop offset="45%" stopColor="#ffd6b8" />
            <stop offset="100%" stopColor="#9ed8cd" />
          </linearGradient>
          <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2e8f85" />
            <stop offset="100%" stopColor="#0d5f57" />
          </linearGradient>
          <linearGradient id="board" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#c98d5f" />
            <stop offset="100%" stopColor="#b57947" />
          </linearGradient>
        </defs>

        {/* sky + sun */}
        <rect x="0" y="0" width="360" height="130" fill="url(#sky)" />
        <motion.circle
          cx="288"
          cy="52"
          r="22"
          fill="#ff9d6b"
          animate={{ opacity: [0.85, 1, 0.85] }}
          transition={{ repeat: Infinity, duration: 5 }}
        />
        <circle cx="288" cy="52" r="30" fill="#ff9d6b" opacity="0.25" />

        {/* far gulls */}
        <path d="M60 46 q5 -6 10 0 M74 52 q4 -5 8 0" stroke="#7c5a43" strokeWidth="1.6" fill="none" strokeLinecap="round" />

        {/* sea */}
        <rect x="0" y="118" width="360" height="52" fill="url(#sea)" />
        <path d="M0 126 q30 4 60 0 t60 0 t60 0 t60 0 t60 0 t60 0" stroke="rgba(255,255,255,0.35)" strokeWidth="2" fill="none" />
        <path d="M0 140 q40 5 80 0 t80 0 t80 0 t80 0 t80 0" stroke="rgba(255,255,255,0.18)" strokeWidth="2" fill="none" />

        {/* boardwalk */}
        <path d="M0 178 L360 164 L360 210 L0 210 Z" fill="url(#board)" />
        {Array.from({ length: 12 }).map((_, i) => (
          <line
            key={i}
            x1={i * 32}
            y1={179 - i * 0.4}
            x2={i * 32 + 8}
            y2={208}
            stroke="rgba(90,50,20,0.25)"
            strokeWidth="2"
          />
        ))}

        {/* current + next station markers */}
        <g>
          <circle cx="30" cy="176" r="5" fill="#0d5f57" stroke="#fff7ec" strokeWidth="2" />
          <text x="30" y="200" textAnchor="middle" fontSize="10" fill="#5b3a22" fontWeight="700">
            {view.currentStation.name}
          </text>
        </g>
        {view.nextStation && (
          <g>
            {/* lighthouse-ish flag pole for next station */}
            <line x1="330" y1="140" x2="330" y2="172" stroke="#8a5a36" strokeWidth="3" />
            <path d="M330 142 l16 5 -16 5 z" fill="#e35d4a" />
            <circle cx="330" cy="174" r="5" fill="#fff7ec" stroke="#0d5f57" strokeWidth="2.5" />
            <text x="326" y="200" textAnchor="end" fontSize="10" fill="#5b3a22" fontWeight="700">
              {view.nextStation.name}
            </text>
          </g>
        )}

        {/* walking buddy */}
        <motion.g
          initial={false}
          animate={{ x: `${x}%`, y: [0, -bob, 0] }}
          transition={{
            x: { type: 'spring', stiffness: 60, damping: 16 },
            y: { repeat: Infinity, duration: 0.9 },
          }}
          style={{ x: `${x}%` }}
        >
          <g transform="translate(-16,148)">
            {/* tail */}
            <motion.path
              d="M2 16 q-6 -2 -5 -8"
              stroke="#c4956a"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
              animate={{ rotate: mood === 'happy' ? [0, 18, 0] : 0 }}
              transition={{ repeat: Infinity, duration: 0.7 }}
              style={{ transformOrigin: '2px 16px' }}
            />
            {/* body */}
            <ellipse cx="14" cy="16" rx="13" ry="9" fill="#d9b896" />
            {/* legs */}
            <motion.g
              animate={{ rotate: [4, -4, 4] }}
              transition={{ repeat: Infinity, duration: 0.5 }}
              style={{ transformOrigin: '14px 22px' }}
            >
              <line x1="8" y1="22" x2="8" y2="28" stroke="#b98d60" strokeWidth="3.4" strokeLinecap="round" />
              <line x1="20" y1="22" x2="20" y2="28" stroke="#b98d60" strokeWidth="3.4" strokeLinecap="round" />
            </motion.g>
            {/* head */}
            <circle cx="27" cy="8" r="9" fill="#d9b896" />
            <ellipse cx="30" cy="11" rx="5" ry="4" fill="#f3e0c8" />
            <circle cx="30.5" cy="7.5" r="1.6" fill="#2a2118" />
            <ellipse cx="34" cy="11" rx="2" ry="1.6" fill="#2a2118" />
            {/* ear */}
            <motion.ellipse
              cx="23"
              cy="2"
              rx="4"
              ry="6"
              fill="#c4956a"
              animate={{ rotate: mood === 'tired' ? -18 : [0, 6, 0] }}
              transition={{ repeat: mood === 'tired' ? 0 : Infinity, duration: 1.4 }}
              style={{ transformOrigin: '23px 6px' }}
            />
            {/* scarf */}
            <path d="M20 13 q7 4 14 0" stroke="#0f766e" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        </motion.g>
      </svg>

      <div className="journey-caption">
        <div>
          <div className="journey-place">{view.currentStation.name}</div>
          <p className="journey-line">「{view.currentStation.narration}」</p>
        </div>
        {view.nextStation ? (
          <div className="journey-next">
            <span className="journey-next-km">{view.kmToNext} km</span>
            <span className="hint">
              到 {view.nextStation.name} · 约 {view.stepsToNext.toLocaleString()} 步
            </span>
          </div>
        ) : (
          <div className="journey-next">
            <span className="journey-next-km">第一季完成</span>
            <span className="hint">{buddyName}想去下一条路</span>
          </div>
        )}
      </div>
    </div>
  )
}
