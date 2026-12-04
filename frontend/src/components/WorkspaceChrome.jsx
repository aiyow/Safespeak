import { ChevronRight } from 'lucide-react'
import { AccountMenu } from './AccountMenu.jsx'
import { Brand } from './Brand.jsx'

export function WorkspaceAvatar({ name }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-subtle text-xs font-semibold text-secondary" role="img" aria-label={name} title={name}>{initials}</span>
}

export function WorkspaceSidebar({ label, sections, selected, onSelect, children }) {
  return (
    <aside className="sticky top-0 flex h-svh min-w-0 flex-col overflow-auto bg-burgundy bg-linear-to-br from-burgundy-top via-burgundy to-burgundy-bottom px-4 py-6 text-white [scrollbar-color:var(--color-burgundy-scroll)_var(--color-burgundy)] max-[720px]:static max-[720px]:h-auto max-[720px]:px-3 max-[720px]:py-3">
      <div className="px-2 py-1 max-[720px]:px-1 max-[720px]:pt-0 max-[720px]:pb-3">
        <Brand inverted workspace />
      </div>
      <div className="mt-5 mb-6 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2.5 max-[720px]:hidden">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-brand-light/20 bg-brand-light/10 text-[0.625rem] font-semibold tracking-wide text-brand-light" aria-hidden="true">CCS</span>
        <div className="min-w-0">
          <p className="text-xs leading-4 font-semibold text-white">College of Computing Studies</p>
          <p className="mt-0.5 text-[0.6875rem] leading-4 text-burgundy-muted">Concern management portal</p>
        </div>
      </div>
      <p className="mb-2.5 px-2.5 text-[0.625rem] font-semibold tracking-[0.16em] text-burgundy-muted uppercase max-[720px]:hidden" aria-hidden="true">Your workspace</p>
      <nav aria-label={label} className="motion-stagger grid shrink-0 gap-1 max-[720px]:flex max-[720px]:overflow-x-auto max-[720px]:border-t max-[720px]:border-white/10 max-[720px]:px-1 max-[720px]:pt-2 max-[720px]:pb-1">
        {sections.map(({ key, label: sectionLabel, icon: Icon }) => (
          <button
            type="button"
            className="motion-nav flex min-h-11 w-full items-center gap-2.5 rounded-lg border-l-[3px] border-transparent px-2.5 py-2 text-left text-[0.8125rem] font-medium text-burgundy-text hover:bg-burgundy-hover hover:text-white focus-visible:outline-offset-[-2px] focus-visible:outline-brand-light aria-[current=page]:border-l-brand-light aria-[current=page]:bg-burgundy-active aria-[current=page]:text-white aria-[current=page]:[&_svg]:text-brand-light max-[720px]:w-auto max-[720px]:shrink-0 max-[720px]:gap-2 max-[720px]:border-b-2 max-[720px]:border-l-0 max-[720px]:whitespace-nowrap max-[720px]:aria-[current=page]:border-b-brand-light"
            key={key}
            aria-current={key === selected ? 'page' : undefined}
            onClick={() => onSelect(key)}
          >
            <Icon size={17} className="shrink-0" aria-hidden="true" /> {sectionLabel}
          </button>
        ))}
      </nav>
      {children}
    </aside>
  )
}

export function WorkspaceSidebarProfile({ name, role }) {
  return (
    <div className="mt-auto pt-6 max-[720px]:hidden">
      <div className="flex min-w-0 items-center gap-2.5 border-t border-white/10 px-2 pt-4 [&_[role=img]]:bg-brand-light/10 [&_[role=img]]:text-brand-light">
        <WorkspaceAvatar name={name} />
        <span className="min-w-0">
          <strong className="block text-xs font-medium [overflow-wrap:anywhere]">{name}</strong>
          <small className="mt-1 block text-xs text-burgundy-muted">{role}</small>
        </span>
      </div>
    </div>
  )
}

export function WorkspaceTopbar({ label, section, role, name, onNotificationNavigate }) {
  return (
    <header className="sticky top-0 z-30 flex min-h-16 min-w-0 items-center justify-between gap-2 border-b border-line bg-surface px-[clamp(16px,3.5vw,40px)] py-2">
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="shrink-0 text-muted max-[640px]:hidden">{label}</span>
        <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-quiet max-[640px]:hidden" />
        <span className="truncate font-medium">{section}</span>
      </div>
      <AccountMenu name={name} role={role} onNotificationNavigate={onNotificationNavigate} />
    </header>
  )
}

export function WorkspaceIntro({ title, description, action }) {
  return (
    <header className="mb-7 flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.045em] [overflow-wrap:anywhere]">{title}</h1>
        {description && <p className="mt-2 text-sm leading-6 text-muted">{description}</p>}
      </div>
      {action}
    </header>
  )
}

export function WorkspaceMetrics({ metrics }) {
  return (
    <dl className="motion-stagger mb-7 grid grid-cols-4 gap-3 max-[1100px]:grid-cols-2 max-[370px]:grid-cols-1" aria-label="Overview counts">
      {metrics.map(({ label, value, detail, icon: Icon }) => (
        <div className="min-w-0 rounded-xl border border-line bg-surface p-4 shadow-card" key={label}>
          <dt className="flex items-center justify-between gap-2 text-sm leading-5 font-medium text-muted">
            {label}
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-subtle text-secondary"><Icon size={17} aria-hidden="true" /></span>
          </dt>
          <dd className="mt-2 mb-1 min-h-9 text-[1.85rem] leading-9 font-semibold tracking-tight tabular-nums">{value}</dd>
          <dd className="text-xs leading-5 text-muted">{detail}</dd>
        </div>
      ))}
    </dl>
  )
}

export function WorkspaceTable({ id, title, description, columns, action, children, flat = false }) {
  return (
    <section className={`min-w-0 overflow-hidden border-line bg-surface ${flat?'border-y':'rounded-xl border shadow-card'}`} aria-labelledby={id}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-[clamp(16px,2vw,24px)] py-4">
        <div className="min-w-0">
          <h2 id={id} className="text-base leading-snug font-semibold">{title}</h2>
          {description && <p className="mt-1 text-sm leading-6 text-muted">{description}</p>}
        </div>
        {action}
      </div>
      <div className="relative min-h-32 overflow-x-auto focus-visible:outline-offset-[-3px]" role="region" aria-labelledby={id} tabIndex={0}>
        <table className="motion-table w-full min-w-[570px] border-collapse text-left">
          <thead className="border-y border-line bg-canvas text-xs text-muted">
            <tr>{columns.map(column => <th key={column} scope="col" className="px-[clamp(10px,1.45vw,19px)] py-3 font-semibold whitespace-nowrap">{column}</th>)}</tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </section>
  )
}
