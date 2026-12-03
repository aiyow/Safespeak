import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Settings, UserRound } from 'lucide-react'
import { NotificationBell } from './NotificationBell.jsx'
import { useAuth } from '../context/authContext.js'
import { SignOutButton } from './SignOutButton.jsx'

export function AccountMenu({ name, role, onNotificationNavigate }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const container = useRef(null)
  const trigger = useRef(null)
  const panelId = useId()
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()

  useEffect(() => {
    if (!open) return
    function dismissOutside(event) {
      if (!container.current?.contains(event.target)) setOpen(false)
    }
    function dismissOnEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [open])

  return (
    <div className="flex shrink-0 items-center gap-2">
      <NotificationBell onNavigate={onNotificationNavigate} />
      <div ref={container} className="relative">
        <button ref={trigger} type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(previous => !previous)} className="flex min-h-11 max-w-[220px] items-center gap-2 rounded-lg border border-field bg-surface px-2 py-1 text-left hover:bg-subtle focus-visible:outline-offset-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-subtle text-[.65rem] font-semibold text-secondary" aria-hidden="true">{initials}</span>
          <span className="min-w-0 max-[420px]:max-w-[105px]">
            <strong className="block truncate text-xs font-semibold text-ink">{name}</strong>
            <span className="block truncate text-[.6rem] text-muted">{role}</span>
          </span>
          <ChevronDown size={12} aria-hidden="true" className={`motion-chevron shrink-0 text-muted ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && (
          <div id={panelId} className="motion-popover absolute top-[calc(100%+8px)] right-0 z-50 w-[260px] max-w-[calc(100vw-32px)] overflow-hidden rounded-lg border border-line bg-white shadow-popover">
            <div className="border-b border-line px-4 py-3">
              <p className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{name}</p>
              <p className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">{user.email}</p>
            </div>
            <div className="py-1">
              <button type="button" onClick={()=>{if(onNotificationNavigate({kind:'profile'})!==false)setOpen(false)}} className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left text-sm text-muted hover:bg-subtle"><UserRound size={16} aria-hidden="true" /> Profile</button>
              {user.role==='admin'&&<button type="button" onClick={()=>{if(onNotificationNavigate({kind:'settings'})!==false)setOpen(false)}} className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left text-sm text-muted hover:bg-subtle"><Settings size={16} aria-hidden="true" /> System settings</button>}
            </div>
            <div className="border-t border-line"><SignOutButton variant="menu" /></div>
          </div>
        )}
      </div>
    </div>
  )
}
