import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { DataTable, PageHeader, inputClass } from '@/components/ui'
import type { DataTableColumn } from '@/components/ui'
import { useArena, useEntityLookups } from '@/hooks/useArena'
import { formatDate, formatRelative } from '@/lib/utils'
import type { AuditLog } from '@/types/domain'

export function AdminAuditPage() {
  const { snapshot } = useArena()
  const lookups = useEntityLookups()
  const [query, setQuery] = useState('')

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const sorted = [...snapshot.auditLogs].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    if (!needle) return sorted
    return sorted.filter((log) => {
      const actor = lookups.user(log.actorId)?.displayName ?? log.actorId
      return [
        actor,
        log.actorId,
        log.action,
        log.entityType,
        log.entityId,
        JSON.stringify(log.metadata),
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [snapshot.auditLogs, lookups, query])

  const columns: DataTableColumn<AuditLog>[] = [
    {
      key: 'created',
      header: 'When',
      render: (log) => (
        <div>
          <p className="text-xs text-slate-200">{formatDate(log.createdAt, 'MMM d, HH:mm:ss')}</p>
          <p className="text-xs text-arena-muted">{formatRelative(log.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (log) => (
        <div>
          <p className="text-slate-200">{lookups.user(log.actorId)?.displayName ?? log.actorId}</p>
          <p className="font-mono text-xs text-arena-muted">{log.actorId}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => <span className="font-mono text-xs text-arena-cyan">{log.action}</span>,
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (log) => (
        <div>
          <p className="text-slate-200">{log.entityType}</p>
          <p className="font-mono text-xs text-arena-muted">{log.entityId}</p>
        </div>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata preview',
      render: (log) => {
        const entries = Object.entries(log.metadata).slice(0, 3)
        return entries.length === 0 ? (
          <span className="text-arena-muted">—</span>
        ) : (
          <span className="font-mono text-xs text-slate-300">
            {entries.map(([key, value]) => `${key}: ${String(value)}`).join(' · ')}
          </span>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="Audit log"
        description="Search the immutable record of administrative decisions, fixture changes, and result decisions."
      />

      <section className="flex flex-col gap-4 rounded-2xl border border-arena-line bg-arena-panel p-5 sm:flex-row sm:items-end sm:justify-between">
        <label className="w-full sm:w-96">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-arena-muted">
            Search audit trail
          </span>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-arena-muted"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Actor, action, entity, or metadata"
              className={`${inputClass} pl-9`}
            />
          </div>
        </label>
        <p className="text-xs text-arena-muted">
          {rows.length} of {snapshot.auditLogs.length} entries shown
        </p>
      </section>

      <DataTable rows={rows} columns={columns} emptyMessage="No audit entries match this search." />
    </div>
  )
}
