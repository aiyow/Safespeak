import { MessageCircleCheck } from 'lucide-react'

export function Brand({ inverted = false, workspace = false }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className={workspace
        ? 'grid size-10 shrink-0 place-items-center rounded-xl border border-brand-light/20 bg-brand-light/10 text-brand-light'
        : 'grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-white'}>
        <MessageCircleCheck size={24} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <strong className={`block text-lg leading-tight font-semibold tracking-tight ${inverted ? 'text-white' : 'text-ink'}`}>SafeSpeak</strong>
        {!workspace && <small className={`mt-1 block text-[0.6875rem] leading-tight ${inverted ? 'text-sidebar-muted' : 'text-muted'}`}>College of Computing Studies</small>}
      </span>
    </div>
  )
}
