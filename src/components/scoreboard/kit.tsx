import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

// "Priya Menon" -> "PM", "Dr. Priya Menon" -> "PM", missing -> "?"
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? '').replace(/\b(dr|mr|mrs|ms|prof)\.?\s+/gi, '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

/* ----------------------------------------------------------------------------
 * Avatar — initials chip, optional gold "achievement" ring
 * -------------------------------------------------------------------------- */
export function Avatar({
  initials,
  size = 'md',
  ring = false,
  className,
}: {
  initials: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  ring?: boolean
  className?: string
}) {
  const sizes = {
    xs: 'h-7 w-7 text-[0.65rem]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-24 w-24 text-2xl',
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full bg-elevated font-semibold tracking-tight text-foreground',
        ring && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
        sizes[size],
        className,
      )}
      aria-hidden
    >
      {initials}
    </span>
  )
}

/* ----------------------------------------------------------------------------
 * Pill — status / label chip
 * -------------------------------------------------------------------------- */
export function Pill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'gold' | 'danger' | 'outline' | 'live' | 'success'
  className?: string
}) {
  const tones = {
    neutral: 'bg-elevated text-muted-foreground',
    gold: 'bg-primary/10 text-primary',
    danger: 'bg-destructive/10 text-destructive',
    success: 'bg-[color:var(--green)]/10 text-[color:var(--green)]',
    outline: 'border border-border text-muted-foreground',
    live: 'bg-destructive text-destructive-foreground',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn('relative flex h-2 w-2', className)}>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
    </span>
  )
}

/* ----------------------------------------------------------------------------
 * Card
 * -------------------------------------------------------------------------- */
export function Card({
  children,
  className,
  interactive = false,
}: {
  children: ReactNode
  className?: string
  interactive?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border-border bg-card text-card-foreground',
        interactive &&
          'transition-all duration-150 hover:border-primary/40 active:translate-y-px',
        className,
      )}
      style={{ borderWidth: 'var(--shell-border-w, 1px)', borderStyle: 'solid', boxShadow: 'var(--shell-shadow, none)' }}
    >
      {children}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * SectionLabel — small all-caps scoreboard header
 * -------------------------------------------------------------------------- */
export function SectionLabel({
  children,
  action,
  className,
}: {
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-3 flex items-center justify-between', className)}>
      <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {children}
      </h2>
      {action}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * StatTile — the core scoreboard cell
 * -------------------------------------------------------------------------- */
export function StatTile({
  label,
  value,
  sub,
  icon: Icon,
  accent = false,
  className,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: LucideIcon
  accent?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between rounded-2xl p-4',
        accent
          ? 'border-primary/30 bg-primary/5'
          : 'border-border bg-card',
        className,
      )}
      style={{ borderWidth: 'var(--shell-border-w, 1px)', borderStyle: 'solid', boxShadow: 'var(--shell-shadow, none)' }}
    >
      <div className="mb-3 flex items-center gap-1.5 text-muted-foreground">
        {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
        <span className="text-[0.7rem] font-medium uppercase tracking-wide">{label}</span>
      </div>
      <div>
        <div
          className={cn(
            'num text-2xl font-semibold leading-none',
            accent ? 'text-primary' : 'text-foreground',
          )}
        >
          {value}
        </div>
        {sub ? <div className="mt-1 text-xs text-muted-foreground">{sub}</div> : null}
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * PageHeading — the one way every (app) page renders its H1 + optional action.
 * Mirrors AdminKit's PageHeader so the two halves of the app share one header
 * vocabulary (title left, actions right, same gap/margin), just using the
 * app-side text-fluid-title class instead of a fixed px size.
 * -------------------------------------------------------------------------- */
export function PageHeading({
  title,
  actions,
  className,
}: {
  title: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-7 flex flex-wrap items-center justify-between gap-3', className)}>
      <h1 className="text-fluid-title">{title}</h1>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * EmptyState — the "nothing here yet" / error-with-retry card, previously
 * re-implemented per page with slightly different padding and border radius.
 * -------------------------------------------------------------------------- */
export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <Card className={cn('max-w-[440px] p-6', className)}>
      <h3 className="mb-2 text-[1.05rem] font-bold">{title}</h3>
      {description ? <p className="mb-3.5 text-sm text-muted-foreground">{description}</p> : null}
      {action}
    </Card>
  )
}

/* ----------------------------------------------------------------------------
 * StatStrip — a row of stat cells sharing 1px seams (profile header, resolver
 * public profile). Previously hand-rolled per page with the same "background:
 * var(--line), gap: 1" seam trick.
 * -------------------------------------------------------------------------- */
export function StatStrip({
  stats,
  className,
}: {
  stats: { label: ReactNode; value: ReactNode }[]
  className?: string
}) {
  return (
    <div
      // two per row on phones once there are four, so labels don't get squeezed or cut off
      className={cn(
        'overflow-hidden rounded-2xl border border-border bg-border',
        stats.length >= 4 && stats.length % 2 === 0 ? 'grid grid-cols-2 sm:flex' : 'flex',
        className,
      )}
      style={{ gap: 1 }}
    >
      {stats.map((s, i) => (
        <div key={i} className="flex-1 bg-card p-5 text-center">
          <div className="num text-2xl font-bold text-primary">{s.value}</div>
          <div className="mt-0.5 text-[11.5px] text-muted-foreground">{s.label}</div>
        </div>
      ))}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * Tabs — pill-style (feed) or underline-style (requests) tab switcher, both
 * previously hand-rolled per page with duplicated active/inactive style objects.
 * -------------------------------------------------------------------------- */
export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  variant = 'pill',
  className,
}: {
  tabs: { key: T; label: string }[]
  active: T
  onChange: (key: T) => void
  variant?: 'pill' | 'underline'
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'mb-5 flex items-center gap-1.5',
        variant === 'underline' && 'gap-1 border-b border-border',
        className,
      )}
    >
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            variant === 'pill'
              ? cn(
                  'rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors',
                  active === t.key
                    ? 'border-primary bg-primary/15 text-primary'
                    : 'border-border text-muted-foreground',
                )
              : cn(
                  '-mb-px min-h-11 border-b-2 px-3.5 py-2.5 text-sm font-extrabold transition-colors',
                  active === t.key
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground',
                ),
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * ListRow — a Link-able row inside a Card list (notifications, upcoming
 * bookings, AI notes, hosted seminars): leading dot/avatar, title + meta, and
 * an optional trailing element, all on one shared spacing scale.
 * -------------------------------------------------------------------------- */
export function ListRow({
  title,
  meta,
  trailing,
  leading,
  href,
  bordered = true,
  className,
}: {
  title: ReactNode
  meta?: ReactNode
  trailing?: ReactNode
  leading?: ReactNode
  href?: string
  bordered?: boolean
  className?: string
}) {
  const content = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{title}</div>
        {meta ? <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div> : null}
      </div>
      {trailing}
    </>
  )
  const rowClass = cn(
    'flex items-center gap-3 py-3.5',
    bordered && 'border-t border-border first:border-t-0',
    className,
  )
  if (href) {
    return (
      <Link href={href} className={cn(rowClass, 'first:pt-0')}>
        {content}
      </Link>
    )
  }
  return <div className={cn(rowClass, 'first:pt-0')}>{content}</div>
}

/* ----------------------------------------------------------------------------
 * ProgressMeter — used everywhere: ladder, seats, speaking time
 * -------------------------------------------------------------------------- */
export function ProgressMeter({
  value,
  max,
  tone = 'gold',
  className,
}: {
  value: number
  max: number
  tone?: 'gold' | 'danger' | 'muted' | 'success'
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const tones = {
    gold: 'bg-primary',
    danger: 'bg-destructive',
    muted: 'bg-muted-foreground/50',
    success: 'bg-[color:var(--green)]',
  }
  return (
    <div
      className={cn('meter-track h-2 w-full overflow-hidden rounded-full bg-elevated', className)}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-300', tones[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}
