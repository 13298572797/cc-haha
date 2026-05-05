import { useMemo, type ReactNode } from 'react'
import type { TranslationKey } from '../../i18n'
import type { SessionListItem } from '../../types/session'

type Props = {
  currentModelName: string | null
  permissionLabel: string
  sessions: SessionListItem[]
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}

type HeatmapCell = {
  key: string
  level: 0 | 1 | 2 | 3 | 4
}

const HEATMAP_DAYS = 35

export function EmptySessionOverview({
  currentModelName,
  permissionLabel,
  sessions,
  t,
}: Props) {
  const sortedSessions = useMemo(
    () => [...sessions].sort((left, right) => Date.parse(right.modifiedAt) - Date.parse(left.modifiedAt)),
    [sessions],
  )

  const totalMessages = sortedSessions.reduce((sum, session) => sum + session.messageCount, 0)
  const activeDays = useMemo(() => new Set(sortedSessions.map((session) => session.modifiedAt.slice(0, 10))).size, [sortedSessions])
  const projectCount = useMemo(() => new Set(sortedSessions.map(getProjectKey).filter(Boolean)).size, [sortedSessions])
  const heroProject = sortedSessions[0] ? getProjectName(sortedSessions[0]) : null
  const heroTitle = heroProject
    ? t('empty.heroTitleProject', { project: heroProject })
    : t('empty.heroTitle')
  const heroSubtitle = sortedSessions.length > 0
    ? t('empty.heroSubtitleActive', {
        sessions: sortedSessions.length,
        projects: Math.max(1, projectCount),
      })
    : t('empty.heroSubtitle')
  const heatmap = useMemo(() => buildHeatmap(sortedSessions), [sortedSessions])

  const metrics = [
    { label: t('empty.metricSessions'), value: formatNumber(sortedSessions.length) },
    { label: t('empty.metricMessages'), value: formatNumber(totalMessages) },
    { label: t('empty.metricWorkspaces'), value: formatNumber(projectCount) },
    { label: t('empty.metricActiveDays'), value: formatNumber(activeDays) },
    { label: t('empty.statusModel'), value: currentModelName ?? t('empty.metricNoModel') },
    { label: t('empty.statusPermission'), value: permissionLabel },
  ]

  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex w-full flex-col gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <PixelPatrickMark />
            <h1
              className="text-[34px] font-semibold leading-[1.15] tracking-[-0.05em] text-[#1F1A15]"
              style={{ fontFamily: "'Manrope', sans-serif" }}
            >
              {heroTitle}
            </h1>
          </div>

          <p
            className="max-w-[520px] text-[14px] leading-7 text-[#7A6F64]"
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            {heroSubtitle}
          </p>
        </div>

        <section className="rounded-[22px] border border-[#E6DED2] bg-[rgba(255,253,250,0.92)] p-4 shadow-[0_14px_40px_rgba(46,34,24,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex rounded-full bg-[#F1ECE4] p-1">
              <SegmentButton active>{t('empty.tabOverview')}</SegmentButton>
              <SegmentButton>{t('empty.cardModels')}</SegmentButton>
            </div>

            <div className="inline-flex rounded-full bg-[#F5F1EA] p-1">
              <RangeButton active>{t('empty.rangeAll')}</RangeButton>
              <RangeButton>{t('empty.range30d')}</RangeButton>
              <RangeButton>{t('empty.range7d')}</RangeButton>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {metrics.map((metric) => (
              <MetricCard key={metric.label} label={metric.label} value={metric.value} />
            ))}
          </div>

          <div className="mt-4">
            <div className="grid grid-cols-7 gap-1.5">
              {heatmap.map((cell) => (
                <div
                  key={cell.key}
                  className={`h-5 rounded-[5px] ${getHeatmapTone(cell.level)}`}
                />
              ))}
            </div>
          </div>

          <p className="mt-3 text-[11px] text-[#8D8175]">
            {t('empty.cardFooter', {
              sessions: sortedSessions.length,
              messages: totalMessages,
            })}
          </p>
        </section>
      </div>
    </div>
  )
}

function PixelPatrickMark() {
  const pixels: Array<[number, number, string]> = [
    [4, 0, '#C95839'],
    [3, 1, '#D86B45'],
    [4, 1, '#E27B55'],
    [5, 1, '#C95839'],
    [2, 2, '#D86B45'],
    [3, 2, '#E27B55'],
    [4, 2, '#E88963'],
    [5, 2, '#E27B55'],
    [6, 2, '#D86B45'],
    [1, 3, '#D86B45'],
    [2, 3, '#E88963'],
    [3, 3, '#E27B55'],
    [4, 3, '#D86B45'],
    [5, 3, '#E27B55'],
    [6, 3, '#E88963'],
    [7, 3, '#D86B45'],
    [0, 4, '#C95839'],
    [1, 4, '#D86B45'],
    [2, 4, '#E27B55'],
    [3, 4, '#E88963'],
    [4, 4, '#D86B45'],
    [5, 4, '#E88963'],
    [6, 4, '#E27B55'],
    [7, 4, '#D86B45'],
    [8, 4, '#C95839'],
    [2, 5, '#D86B45'],
    [3, 5, '#E27B55'],
    [4, 5, '#C95839'],
    [5, 5, '#E27B55'],
    [6, 5, '#D86B45'],
    [2, 6, '#E88963'],
    [3, 6, '#C95839'],
    [4, 6, '#D86B45'],
    [5, 6, '#C95839'],
    [6, 6, '#E88963'],
    [1, 7, '#B84F33'],
    [2, 7, '#D86B45'],
    [3, 7, '#B84F33'],
    [5, 7, '#B84F33'],
    [6, 7, '#D86B45'],
    [7, 7, '#B84F33'],
  ]

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 32"
      className="h-[24px] w-[27px] shrink-0 overflow-visible"
      shapeRendering="crispEdges"
    >
      <g filter="url(#pixelPatrickShadow)">
        {pixels.map(([x, y, fill]) => (
          <rect
            key={`${x}-${y}`}
            x={x * 4}
            y={y * 4}
            width="4"
            height="4"
            rx="0.55"
            fill={fill}
          />
        ))}
      </g>
      <defs>
        <filter id="pixelPatrickShadow" x="-4" y="-4" width="44" height="40" colorInterpolationFilters="sRGB">
          <feDropShadow dx="0" dy="1" stdDeviation="0.45" floodColor="#8D3E2A" floodOpacity="0.16" />
        </filter>
      </defs>
    </svg>
  )
}

function SegmentButton({
  active,
  children,
}: {
  active?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
        active
          ? 'bg-[#DEDBD6] text-[#2E2822]'
          : 'text-[#62574C] hover:text-[#2E2822]'
      }`}
    >
      {children}
    </button>
  )
}

function RangeButton({
  active,
  children,
}: {
  active?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
        active
          ? 'bg-[#E6E1D8] text-[#2E2822]'
          : 'text-[#7C7064] hover:text-[#2E2822]'
      }`}
    >
      {children}
    </button>
  )
}

function MetricCard({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="rounded-[12px] bg-[#ECE8E1] px-3 py-2.5">
      <div className="text-[11px] text-[#84796F]">{label}</div>
      <div className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.04em] text-[#201A15]">
        {value}
      </div>
    </div>
  )
}

function buildHeatmap(sessions: SessionListItem[]): HeatmapCell[] {
  const counts = new Map<string, number>()

  for (const session of sessions) {
    const key = session.modifiedAt.slice(0, 10)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  const today = new Date()
  const days = [...Array(HEATMAP_DAYS)].map((_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (HEATMAP_DAYS - index - 1))
    const key = toDateKey(date)
    return {
      key,
      count: counts.get(key) ?? 0,
    }
  })

  const maxCount = days.reduce((max, day) => Math.max(max, day.count), 0)

  return days.map((day) => ({
    key: day.key,
    level: resolveHeatmapLevel(day.count, maxCount),
  }))
}

function resolveHeatmapLevel(count: number, maxCount: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || maxCount <= 0) return 0
  if (count === maxCount) return 4
  if (count >= Math.max(1, Math.ceil(maxCount * 0.66))) return 3
  if (count >= Math.max(1, Math.ceil(maxCount * 0.33))) return 2
  return 1
}

function getHeatmapTone(level: 0 | 1 | 2 | 3 | 4) {
  switch (level) {
    case 4:
      return 'bg-[#3871D9]'
    case 3:
      return 'bg-[#6F99EB]'
    case 2:
      return 'bg-[#A7C0F2]'
    case 1:
      return 'bg-[#D8E3F6]'
    default:
      return 'bg-[#EEECE7]'
  }
}

function toDateKey(value: Date) {
  const year = value.getFullYear()
  const month = `${value.getMonth() + 1}`.padStart(2, '0')
  const day = `${value.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getProjectKey(session: Pick<SessionListItem, 'projectPath' | 'workDir'>) {
  return (session.workDir || session.projectPath || '').trim()
}

function getProjectName(session: Pick<SessionListItem, 'projectPath' | 'workDir' | 'title'>) {
  const key = getProjectKey(session)
  if (!key) return session.title || 'Untitled'

  const normalized = key.replace(/\\/g, '/').split('/').filter(Boolean)
  return normalized[normalized.length - 1] || key
}

function formatNumber(value: number) {
  return value.toLocaleString()
}
