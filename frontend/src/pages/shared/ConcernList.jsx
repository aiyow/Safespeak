import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { useApiList } from '../../hooks/useApiList.js'
import { WorkspaceTable } from '../../components/WorkspaceChrome.jsx'
import { Feedback, Pagination, inputClass, buttonClass, dateText, ModuleTitle } from '../../components/ModuleUI.jsx'
import { concernStatuses, statusText } from '../../services/concern-format.js'
import { FilterBar } from '../../components/FilterBar.jsx'
import { RejectConcernDialog } from './RejectConcernDialog.jsx'
export function StatusBadge({ status }) {
  const colors = {
    under_review: 'bg-warning-soft text-warning',
    in_progress: 'bg-warning-soft text-warning',
    resolved: 'bg-positive-soft text-positive',
    closed: 'bg-subtle text-secondary',
    rejected: 'bg-danger-soft text-danger',
  }
  const color = colors[status] || 'bg-subtle text-secondary'
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${color}`}>{statusText(status)}</span>
}
export function ConcernRows({ rows, onOpen, staff = false, onReject }) {
  return rows.map(row => <tr key={row.id} className="border-t border-line text-sm hover:bg-canvas">
    <td className="p-4"><p className="text-xs text-muted">{row.referenceNumber}</p><button className="mt-1 text-left font-semibold text-secondary hover:underline [overflow-wrap:anywhere]" onClick={() => onOpen(row.id)}>{row.title}</button>{staff && <p className="mt-1 text-xs text-muted">{row.studentName}</p>}</td>
    <td className="p-4 text-xs">{row.categoryName}</td><td className="p-4"><StatusBadge status={row.status} /></td>
    {staff && <td className={`p-4 text-xs ${row.handlerName?'':'text-muted'}`}>{row.handlerName||'Unassigned'}</td>}<td className="p-4 text-xs whitespace-nowrap">{dateText(row.createdAt)}</td>
    <td className="p-4"><div className="flex flex-wrap gap-2"><button type="button" className={`${buttonClass} gap-1.5`} onClick={() => onOpen(row.id)}>{onReject?'Open':'Details'}<span className="sr-only"> {row.referenceNumber}</span>{onReject&&<ArrowUpRight size={14} aria-hidden="true"/>}</button>{onReject&&['submitted','under_review'].includes(row.status)&&!row.handlerName&&<button type="button" className={`${buttonClass} text-danger`} onClick={()=>onReject(row.id)}>Reject<span className="sr-only"> concern {row.referenceNumber}</span></button>}</div></td>
  </tr>)
}
export function ConcernList({ title, view, staff = false, coordinator = false, onOpen }) {
  const [filters,setFilters] = useState({page:1})
  const [rejecting,setRejecting] = useState(null)
  const list = useApiList('/concerns',{...filters,view})
  const activeStatus=filters.status||''
  const resultCount=list.pagination.total
  const columns=['Concern','Category','Status',...(staff?['Assigned to']:[]),'Submitted','Actions']
  function search(event) { event.preventDefault(); setFilters({...Object.fromEntries([...new FormData(event.currentTarget)].filter(([,value])=>value)),page:1}) }
  return <section><ModuleTitle>{title}</ModuleTitle>
    {coordinator&&<div role="group" aria-label="Quick status filters" className="flex flex-wrap gap-x-5 border-b border-line">
      {['','submitted','under_review','resolved'].map(status=><button key={status} type="button" aria-pressed={activeStatus===status} onClick={()=>setFilters(previous=>({...previous,status,page:1}))} className={`min-h-11 border-b-2 px-1 text-sm transition-colors ${activeStatus===status?'border-ink font-semibold text-ink':'border-transparent font-medium text-muted hover:text-ink'}`}>{status?statusText(status):'All concerns'}</button>)}
    </div>}
    <FilterBar onSubmit={search} applied={filters} placeholder={staff?'Search reference, title, or student':'Search reference or title'} embedded={coordinator} className={coordinator?'py-4':'mb-4'}>
      <label className="grid flex-[1_1_140px] gap-2 text-xs">Status<select key={activeStatus} name="status" defaultValue={activeStatus} className={inputClass}><option value="">All statuses</option>{concernStatuses.map(status=><option key={status} value={status}>{statusText(status)}</option>)}</select></label>
      <label className="grid flex-[1_1_160px] gap-2 text-xs">Category<select name="categoryId" className={inputClass}><option value="">All categories</option>{list.categories?.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      {coordinator && <><label className="grid flex-[1_1_160px] gap-2 text-xs">Assigned to<select name="assigneeId" className={inputClass}><option value="">All personnel</option>{list.assignees?.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label className="grid gap-2 text-xs">From<input type="date" name="from" className={inputClass} /></label><label className="grid gap-2 text-xs">To<input type="date" name="to" className={inputClass} /></label></>}
    </FilterBar>
    <Feedback {...list} reload={list.reload} />
    <WorkspaceTable id={`concern-list-${view}`} title={coordinator?'Results':title} columns={columns} flat={coordinator} action={coordinator&&!list.loading&&!list.error&&<span role="status" className="text-sm text-muted">{resultCount} {resultCount===1?'concern':'concerns'}</span>}>
      <ConcernRows rows={list.loading?[]:list.data} staff={staff} onOpen={onOpen} onReject={coordinator?setRejecting:undefined}/>
      {coordinator&&!list.loading&&!list.error&&!list.data.length&&<tr><td colSpan={columns.length} className="px-4 py-8 text-sm text-muted">No concerns match the current view.</td></tr>}
    </WorkspaceTable>
    {(!coordinator||resultCount>list.pagination.pageSize)&&<Pagination {...list} page={filters.page} onPage={page=>setFilters(previous=>({...previous,page}))}/>}
    {rejecting&&<RejectConcernDialog id={rejecting} onClose={()=>setRejecting(null)} onRejected={()=>{setRejecting(null);list.reload()}}/>}
  </section>
}
