import { useId, useState } from 'react'
import { Search, SlidersHorizontal, ChevronDown } from 'lucide-react'
import { inputClass, buttonClass } from './ModuleUI.jsx'

// Collapsing controls changes their presentation, not the user's applied selections.
export function FilterBar({ children, onSubmit, applied = {}, hasSearch = true, searchLabel = 'Search', placeholder = 'Search', maxLength = 200, submitLabel = 'Search', className = '', actions, embedded = false }) {
  const [open,setOpen] = useState(false)
  const panelId = useId()
  const count = Object.entries(applied).filter(([key,value]) => !['search','page','pageSize','categoryPage','personnelPage','datePage'].includes(key) && value && !['all','false'].includes(value)).length
  return <form onSubmit={onSubmit} className={`filter-bar min-w-0 ${embedded?'':'rounded-xl border border-line bg-white p-4'} ${className}`}>
    <div className={`flex min-w-0 flex-wrap gap-3 ${hasSearch?'items-end':'items-center'}`}>
      {hasSearch ? <label className="grid min-w-0 grow basis-[200px] gap-2 text-xs">
        {searchLabel}<span className="relative block min-w-0"><Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet" aria-hidden="true"/><input name="search" defaultValue={applied.search||''} placeholder={placeholder} maxLength={maxLength} className={`${inputClass} w-full pl-10`}/></span>
      </label> : <p className="min-w-0 flex-1 self-center text-sm font-medium text-muted">Filters{count>0&&<span className="ml-2 rounded-full bg-subtle px-2 py-0.5 text-xs text-secondary">{count} active</span>}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {hasSearch && <button type="submit" className={buttonClass}>{submitLabel}</button>}
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={()=>setOpen(value=>!value)} className={`${buttonClass} gap-2 whitespace-nowrap`}>
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span className="grid">
            <span className={`col-start-1 row-start-1 ${open?'invisible':''}`}>Show filters</span>
            <span className={`col-start-1 row-start-1 ${open?'':'invisible'}`}>Hide filters</span>
          </span>
          {hasSearch && count > 0 && <span className="rounded-full bg-subtle px-1.5 text-xs">{count}<span className="sr-only"> active</span></span>}
          <ChevronDown size={13} className={`motion-filter-chevron ${open?'rotate-180':''}`} aria-hidden="true" />
        </button>
        {actions}
      </div>
    </div>
    <div id={panelId} inert={!open} aria-hidden={!open} className={`motion-filter-panel -mx-1.5 grid min-w-0 ${open?'grid-rows-[1fr]':'grid-rows-[0fr]'}`}>
      <div className="min-h-0 min-w-0 overflow-hidden">
        <div className={`motion-filter-content px-1.5 pt-3 pb-1.5 ${open?'opacity-100':'opacity-0'}`}>
          <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-3 [&_label]:min-w-0 [&_input]:w-full [&_select]:w-full">{children}</div>
          {!hasSearch && <button type="submit" className={`${buttonClass} mt-3`}>Apply filters</button>}
        </div>
      </div>
    </div>
  </form>
}
