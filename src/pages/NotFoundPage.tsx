import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { buttonClass } from '@/components/ui'

export function NotFoundPage() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-lg rounded-3xl border border-arena-line bg-arena-panel/60 px-6 py-12 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-arena-cyan/10 text-arena-cyan">
          <Compass size={28} />
        </span>
        <p className="mt-6 font-mono text-xs uppercase tracking-[0.3em] text-arena-cyan">
          Error 404
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold text-white">Page not found</h1>
        <p className="mt-3 text-sm text-arena-muted">
          The arena you are looking for is off the bracket. Head back home to find live events.
        </p>
        <Link to="/" className={buttonClass}>
          <ArrowLeft size={16} /> Back home
        </Link>
      </div>
    </div>
  )
}
