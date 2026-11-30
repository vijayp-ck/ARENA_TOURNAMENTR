import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="animate-fade-in">
        {eyebrow ? (
          <p className="mb-1 font-mono text-xs uppercase tracking-[0.2em] text-arena-cyan">{eyebrow}</p>
        ) : null}
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-sm text-arena-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

type StatCardProps = {
  label: string
  value: string | number
  hint?: string
  icon: LucideIcon
  tone?: 'cyan' | 'violet' | 'lime' | 'rose'
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'cyan' }: StatCardProps) {
  const tones = {
    cyan: 'text-arena-cyan bg-arena-cyan/10',
    violet: 'text-arena-violet bg-arena-violet/10',
    lime: 'text-arena-lime bg-arena-lime/10',
    rose: 'text-arena-rose bg-arena-rose/10',
  }
  return (
    <div className="rounded-2xl border border-arena-line bg-arena-panel p-5 shadow-glow">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-arena-muted">{label}</p>
          <p className="mt-2 font-display text-3xl font-bold text-white">{value}</p>
          {hint ? <p className="mt-1 text-xs text-arena-muted">{hint}</p> : null}
        </div>
        <span className={cn('rounded-xl p-2.5', tones[tone])}>
          <Icon size={20} />
        </span>
      </div>
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase()
  const className =
    normalized.includes('active') || normalized.includes('approved') || normalized.includes('verified')
      ? 'border-arena-lime/30 bg-arena-lime/10 text-arena-lime'
      : normalized.includes('pending') || normalized.includes('live') || normalized.includes('registration')
        ? 'border-arena-cyan/30 bg-arena-cyan/10 text-arena-cyan'
        : normalized.includes('rejected') || normalized.includes('cancelled') || normalized.includes('suspended')
          ? 'border-arena-rose/30 bg-arena-rose/10 text-arena-rose'
          : normalized.includes('completed')
            ? 'border-arena-violet/30 bg-arena-violet/10 text-arena-violet'
            : 'border-arena-line bg-arena-elevated text-arena-muted'
  return (
    <span className={cn('inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize', className)}>
      {status.replaceAll('_', ' ')}
    </span>
  )
}

export function LoadingState({ label = 'Loading arena data…' }: { label?: string }) {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-arena-muted">
      <LoaderCircle className="animate-spin text-arena-cyan" size={26} />
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-arena-line bg-arena-panel/50 p-10 text-center">
      <p className="font-display text-lg font-semibold text-white">{title}</p>
      {description ? <p className="mx-auto mt-2 max-w-md text-sm text-arena-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-arena-rose/30 bg-arena-rose/10 p-4 text-sm text-arena-rose">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl rounded-2xl border border-arena-line bg-arena-panel shadow-2xl">
        <div className="flex items-center justify-between border-b border-arena-line px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-arena-muted hover:bg-arena-elevated hover:text-white" aria-label="Close dialog">
            ✕
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-5">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-arena-line px-5 py-4">{footer}</div> : null}
      </div>
    </div>
  )
}

export function FormField({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-arena-muted">{hint}</span> : null}
    </label>
  )
}

export type DataTableColumn<T> = {
  key: string
  header: string
  render: (row: T) => ReactNode
  className?: string
}

export function DataTable<T>({
  rows,
  columns,
  emptyMessage = 'No records found.',
  onRowClick,
}: {
  rows: T[]
  columns: DataTableColumn<T>[]
  emptyMessage?: string
  onRowClick?: (row: T) => void
}) {
  if (rows.length === 0) return <EmptyState title={emptyMessage} />
  return (
    <div className="overflow-x-auto rounded-2xl border border-arena-line bg-arena-panel">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-arena-elevated text-xs uppercase tracking-wider text-arena-muted">
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={cn('px-4 py-3 font-semibold', column.className)}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-arena-line">
          {rows.map((row, index) => (
            <tr
              key={index}
              className={cn('transition-colors hover:bg-arena-elevated/50', onRowClick ? 'cursor-pointer' : '')}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((column) => (
                <td key={column.key} className={cn('px-4 py-3 align-middle text-slate-200', column.className)}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const inputClass =
  'w-full rounded-lg border border-arena-line bg-arena-ink px-3 py-2 text-sm text-white outline-none transition focus:border-arena-cyan focus:ring-2 focus:ring-arena-cyan/20'

export const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-arena-cyan px-4 py-2 text-sm font-semibold text-arena-ink transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50'

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-arena-line bg-arena-elevated px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-arena-cyan hover:text-white disabled:cursor-not-allowed disabled:opacity-50'

export const dangerButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-arena-rose/40 bg-arena-rose/10 px-4 py-2 text-sm font-semibold text-arena-rose transition hover:bg-arena-rose/20 disabled:cursor-not-allowed disabled:opacity-50'
