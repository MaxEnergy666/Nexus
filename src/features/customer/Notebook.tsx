import { useLanguage } from '../../i18n/Language'

// The notebook is an axonometric vector drawing. Keyboard, display and detail
// marks share two local coordinate planes so the blueprint scales cleanly.
type Point = [number, number]
type Plane = (u: number, v: number) => Point
const deck: Plane = (u, v) => [154 + 230 * u - 74 * v, 120 + 33 * u + 40 * v]
const screen: Plane = (u, v) => [154 + 230 * u - 12 * v, 119 + 33 * u - 117 * v]
const pts = (points: Point[]) => points.map((p) => p.map((x) => x.toFixed(2)).join(',')).join(' ')
const rect = (plane: Plane, x: number, y: number, w: number, h: number) =>
  pts([plane(x, y), plane(x + w, y), plane(x + w, y + h), plane(x, y + h)])
function landscape(u: number, v: number): Point {
  const a = Math.exp(-((u - 0.48) ** 2 / 0.026 + (v - 0.53) ** 2 / 0.092)) * 0.37
  const b = Math.exp(-((u - 0.72) ** 2 / 0.018 + (v - 0.63) ** 2 / 0.13)) * 0.21
  const c = 0.04 * Math.sin(12 * u + 7 * v) * Math.sin(Math.PI * u)
  return screen(0.075 + 0.85 * u, 0.16 + 0.35 * v + a + b + c)
}
export default function Notebook() {
  const { t } = useLanguage()
  const mesh = (axis: 'u' | 'v', k: number, count: number) =>
    pts(
      Array.from({ length: 53 }, (_, i) =>
        landscape(axis === 'u' ? k / count : i / 52, axis === 'v' ? k / count : i / 52)
      )
    )
  return (
    <svg
      className="notebook-art"
      viewBox="0 -12 480 228"
      role="img"
      aria-label={t('Technical wireframe of the AI development laptop')}
    >
      <defs>
        <linearGradient id="nb-deck" x2=".5" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#284c47" />
          <stop offset="1" stopColor="#17312f" />
        </linearGradient>
        <linearGradient id="nb-glass" x2="1" y2="1">
          <stop stopColor="#15332e" />
          <stop offset="1" stopColor="#0b201f" />
        </linearGradient>
        <pattern id="nb-grid" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".45" fill="#81dabc" opacity=".45" />
        </pattern>
      </defs>
      <g fill="none" stroke="#527d71" opacity=".5" strokeWidth=".65">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d={'M' + (-32 + i * 50) + ' 113 l228 84'} />
        ))}
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={'M' + i * 47 + ' 118 l-134 78'} />
        ))}
        <path strokeDasharray="3 7" d="M140 -9v195m245-152v166M60 158l373 54" />
      </g>
      <g stroke="#92d4be" strokeWidth="1.15" strokeLinejoin="round">
        <polygon
          points={pts([deck(0, 1), deck(1, 1), deck(1, 0), [384, 158], [310, 199], [80, 165]])}
          fill="#0e2823"
        />
        <polygon points={rect(deck, 0, 0, 1, 1)} fill="url(#nb-deck)" />
        {Array.from({ length: 5 }, (_, row) =>
          Array.from({ length: 14 }, (_, col) => (
            <polygon
              key={row + '-' + col}
              points={rect(deck, 0.066 + col * 0.063, 0.09 + row * 0.099, 0.05, 0.069)}
              fill="#152b29"
              stroke="#82ae9d"
              strokeWidth=".68"
            />
          ))
        )}
        <polygon
          points={rect(deck, 0.385, 0.66, 0.27, 0.245)}
          fill="none"
          stroke="#77a597"
          strokeWidth=".85"
        />
        <path d="M175 175.2l35 5" stroke="#9ac4b5" strokeWidth="1.5" />
        <polygon points={rect(screen, 0, 0, 1, 1)} fill="#213e35" />
        <polygon
          points={rect(screen, 0.017, 0.026, 0.966, 0.95)}
          fill="#0e2521"
          stroke="#72a293"
          strokeWidth=".7"
        />
        <polygon
          points={rect(screen, 0.037, 0.064, 0.926, 0.882)}
          fill="url(#nb-glass)"
          stroke="#547e6c"
          strokeWidth=".65"
        />
        <polygon points={rect(screen, 0.037, 0.064, 0.926, 0.882)} fill="url(#nb-grid)" stroke="none" />
        <circle cx={screen(0.5, 0.967)[0]} cy={screen(0.5, 0.967)[1]} r=".9" fill="#b5ecd4" stroke="none" />
      </g>
      <g fill="none" stroke="#8be5bb" strokeWidth=".75" opacity=".9">
        {Array.from({ length: 29 }, (_, i) => (
          <polyline key={i} points={mesh('u', i, 28)} />
        ))}
        {Array.from({ length: 17 }, (_, i) => (
          <polyline key={i} points={mesh('v', i, 16)} />
        ))}
      </g>
      <g fill="none" stroke="#9bcbb5" strokeWidth=".85" opacity=".8">
        <path d="M169 99l-54-8-20-20H65m286 92 30 6 21-8h34" />
        <circle cx="169" cy="99" r="2.4" />
        <circle cx="351" cy="163" r="2.4" />
        <path d="M56 70h5m-2.5-2.5v5M443 160h5m-2.5-2.5v5" />
      </g>
    </svg>
  )
}
