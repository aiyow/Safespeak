import { useEffect,useId,useRef,useState } from 'react'
import { ArrowLeft,RefreshCw,UsersRound,Send,Shapes,ShieldX,ChevronDown,Search } from 'lucide-react'
import { ConcernAttachment } from '../../components/ConcernAttachment.jsx'
import { api } from '../../services/api.js'
import { useApiList } from '../../hooks/useApiList.js'
import { useAuth } from '../../context/authContext.js'
import { Feedback,Modal,Pagination,inputClass,buttonClass,primaryClass,dateText } from '../../components/ModuleUI.jsx'
import { StatusBadge } from './ConcernList.jsx'
import { RejectConcernDialog } from './RejectConcernDialog.jsx'
import { statusText } from '../../services/concern-format.js'
import { ReferralRequest } from '../personnel/Referrals.jsx'
import { useNotifications } from '../../context/notificationContext.js'

const actionPrimary=`${primaryClass} w-full`
const statusActions = {
  under_review: 'Start review',
  in_progress: 'Start work',
  resolved: 'Resolve concern',
  closed: 'Close concern',
}

const nextSteps = {
  student: {
    submitted: 'A coordinator will review your concern.',
    under_review: 'The coordinator will decide whether to assign your concern.',
    assigned: 'Your assigned handler will start work.',
    in_progress: 'Your handler will share a written resolution when the work is complete.',
    resolved: 'A coordinator will review the resolution and close the concern.',
    closed: 'The concern is closed. You can still read the resolution.',
    rejected: 'The concern is read-only. You can read the reason in the history.',
  },
  handler: {
    submitted: 'A coordinator will review the concern.',
    under_review: 'A coordinator will decide whether to assign the concern.',
    assigned: 'Start work when you are ready to handle the concern.',
    in_progress: 'When the work is complete, record a resolution for the student.',
    resolved: 'A coordinator will review the resolution and close the concern.',
    closed: 'The concern is closed and read-only.',
    rejected: 'The concern was rejected and is read-only.',
  },
}

function HandlerSearch({record,selected,onSelect,busy}) {
  const listId=useId()
  const input=useRef(null)
  const [text,setText]=useState(selected?.fullName||'')
  const [open,setOpen]=useState(false)
  const [page,setPage]=useState(1)
  const [retry,setRetry]=useState(0)
  const [activeId,setActiveId]=useState(null)
  const [result,setResult]=useState(null)
  const search=text.trim()
  const expanded=open&&Boolean(search)&&!busy
  const requestKey=JSON.stringify([record.id,search,page,retry])
  const current=result?.key===requestKey?result:null
  const options=current?.data||[]
  const selectable=options.filter(person=>person.id!==record.handlerId)
  const activeIndex=selectable.findIndex(person=>person.id===activeId)
  const optionId=id=>`${listId}-${id}`

  useEffect(()=>{
    if(!expanded)return
    const controller=new AbortController()
    // Wait for typing to pause and discard requests for a previous search or page.
    const timer=window.setTimeout(async()=>{
      try {
        const response=await api(`/concerns/${record.id}/eligible-personnel`,{params:{page,search},signal:controller.signal})
        if(!controller.signal.aborted)setResult({key:requestKey,...response})
      } catch(error) {
        if(!controller.signal.aborted)setResult({key:requestKey,error:error.message})
      }
    },250)
    return ()=>{window.clearTimeout(timer);controller.abort()}
  },[expanded,page,record.id,requestKey,search])

  function close(){setOpen(false);setActiveId(null)}
  function select(person){
    if(busy||person.id===record.handlerId)return
    input.current.focus()
    setText(person.fullName)
    onSelect(person)
    close()
  }

  function handleKey(event) {
    if(event.nativeEvent.isComposing)return
    if(event.key==='Escape'&&expanded){event.preventDefault();close()}
    if(event.key==='Enter'&&expanded&&activeIndex!==-1){event.preventDefault();select(selectable[activeIndex])}
    if((event.key==='ArrowDown'||event.key==='ArrowUp')&&search){
      event.preventDefault()
      setOpen(true)
      if(!expanded||!selectable.length)return
      const step=event.key==='ArrowDown'?1:-1
      const index=activeIndex===-1&&step<0?selectable.length-1:Math.max(0,Math.min(activeIndex+step,selectable.length-1))
      const id=selectable[index].id
      setActiveId(id)
      document.getElementById(optionId(id))?.scrollIntoView({block:'nearest'})
    }
  }

  function changePage(next){input.current.focus();setPage(next);setActiveId(null)}
  const pageCount=current?.pagination?Math.ceil(current.pagination.total/current.pagination.pageSize):0

  return <div className="relative" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))close()}}>
    <div className="relative">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet" aria-hidden="true"/>
      <input ref={input} role="combobox" aria-label="Search eligible personnel" aria-expanded={expanded} aria-controls={expanded?listId:undefined} aria-autocomplete="list" aria-activedescendant={expanded&&activeIndex!==-1?optionId(activeId):undefined}
        autoComplete="off" maxLength={200} placeholder="Search by name" value={text} disabled={busy} className={`${inputClass} w-full pr-9 pl-9`}
        onFocus={()=>{if(!selected)setOpen(true)}} onClick={()=>setOpen(true)} onKeyDown={handleKey}
        onChange={event=>{setText(event.target.value);onSelect(null);setPage(1);setActiveId(null);setOpen(true)}}/>
      <ChevronDown size={16} className={`pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted ${expanded?'rotate-180':''}`} aria-hidden="true"/>
    </div>
    {expanded&&<div className="mt-1.5 overflow-hidden rounded-lg border border-field bg-surface shadow-popover sm:absolute sm:inset-x-0 sm:top-full sm:z-20">
      <ul id={listId} role="listbox" aria-label="Matching personnel" aria-busy={!current} className="max-h-56 overflow-y-auto overscroll-contain">
        {options.map(person=><li key={person.id} id={optionId(person.id)} role="option" aria-selected={person.id===activeId} aria-disabled={person.id===record.handlerId||undefined}
          className={`flex min-h-11 items-center px-3 py-2 text-sm [overflow-wrap:anywhere] ${person.id===record.handlerId?'text-muted':'cursor-pointer hover:bg-subtle'} ${person.id===activeId?'bg-subtle':''}`}
          onMouseDown={event=>event.preventDefault()} onClick={()=>select(person)}>
          <span className="min-w-0">{person.fullName}{person.id===record.handlerId&&<span className="ml-2 text-xs text-muted">Current handler</span>}</span>
        </li>)}
      </ul>
      {!current&&<p role="status" className="px-3 py-2.5 text-sm text-muted">Searching…</p>}
      {current?.error&&<div role="alert" className="px-3 py-2.5 text-sm text-danger">{current.error} <button type="button" className="underline" onClick={()=>{input.current.focus();setRetry(value=>value+1)}}>Try again</button></div>}
      {current&&!current.error&&!options.length&&<p role="status" className="px-3 py-2.5 text-sm text-muted">No matching handlers for <strong className="[overflow-wrap:anywhere]">{record.categoryName}</strong>.</p>}
      {pageCount>1&&<div className="flex flex-wrap items-center justify-between gap-1 border-t border-line px-2 py-1 text-xs text-muted">
        <button type="button" className={buttonClass} disabled={page===1} onClick={()=>changePage(page-1)}>Previous</button>
        <span>{page} of {pageCount}</span>
        <button type="button" className={buttonClass} disabled={page>=pageCount} onClick={()=>changePage(page+1)}>Next</button>
      </div>}
    </div>}
  </div>
}

function AssignmentEditor({ record, busy, onSave }) {
  const [selected,setSelected]=useState(null)
  const [reason,setReason]=useState('')
  const [confirm,setConfirm]=useState(false)

  if(confirm)return <div>
    <div className="border-y border-line py-3 text-sm leading-6">
      <p>{record.handlerName?'Reassign':'Assign'} this concern to <strong>{selected.fullName}</strong>?</p>
      {record.handlerName&&<p className="mt-1 text-muted">The previous handler will lose access through this assignment.</p>}
      {reason.trim()&&<p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{reason.trim()}</p>}
    </div>
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <button type="button" className={buttonClass} disabled={busy} onClick={()=>setConfirm(false)}>Back</button>
      <button type="button" className={primaryClass} disabled={busy} onClick={()=>onSave('assignments','POST',{assignedTo:selected.id,...(reason.trim()?{reason:reason.trim()}:{})})}>{busy?'Saving…':'Confirm assignment'}</button>
    </div>
  </div>

  return <div>
    <HandlerSearch record={record} selected={selected} onSelect={setSelected} busy={busy}/>
    {selected&&<form onSubmit={event=>{event.preventDefault();setConfirm(true)}} className="mt-4">
      <label className="grid gap-2 text-sm">{record.handlerName?'Reassignment reason':'Assignment note (optional)'}<textarea value={reason} onChange={event=>setReason(event.target.value)} required={!!record.handlerName} maxLength={5000} rows={3} className={inputClass}/></label>
      <button className={`${actionPrimary} mt-4`} disabled={busy||!!record.handlerName&&!reason.trim()}>Review assignment</button>
    </form>}
  </div>
}
function CategoryEditor({ record, busy, onSave }) {
  const choices=useApiList('/categories')
  return <form onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);onSave('category','PATCH',{categoryId:data.get('categoryId'),reason:data.get('reason').trim()})}}><fieldset disabled={busy} className="grid gap-4"><label className="grid gap-2 text-sm">Category<select name="categoryId" defaultValue="" required className={inputClass}><option value="">Select an active category</option>{choices.data.filter(item=>item.id!==record.categoryId).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><Feedback {...choices} reload={choices.reload}/><label className="grid gap-2 text-sm">Reason<textarea name="reason" required maxLength={5000} rows={3} className={inputClass}/></label><p className="text-xs leading-6 text-muted">The current handler must be eligible for the new category. This reason is visible only to authorized personnel.</p><button className={primaryClass} disabled={choices.loading||!!choices.error}>Save category correction</button></fieldset></form>
}

function ActionSection({title,icon:Icon,children,className=''}) {
  return <details className={`motion-disclosure group border-t border-line ${className}`}>
    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-1 py-3 text-sm font-medium hover:bg-canvas [&::-webkit-details-marker]:hidden">
      <span className="flex min-w-0 items-center gap-2"><Icon size={15} className="shrink-0 text-muted" aria-hidden="true"/>{title}</span>
      <ChevronDown size={15} className="motion-filter-chevron shrink-0 text-muted group-open:rotate-180" aria-hidden="true"/>
    </summary>
    <div className="min-w-0 pb-4">{children}</div>
  </details>
}
function nextStatusFor({status,permissions}) {
  if(permissions.coordinate&&status==='submitted')return 'under_review'
  if(permissions.isHandler&&status==='assigned')return 'in_progress'
  if(permissions.isHandler&&status==='in_progress')return 'resolved'
  if(permissions.coordinate&&status==='resolved')return 'closed'
  return null
}

function StatusEditor({next,busy,onSubmit}) {
  const [note,setNote]=useState(''),[error,setError]=useState('')
  const resolving=next==='resolved'

  function submit(event) {
    event.preventDefault()
    setError('')
    const summary=note.trim()
    if(resolving&&!summary){setError('Enter a resolution summary.');return}
    const data={status:next}
    if(resolving)data.resolutionSummary=summary
    else if(summary)data.reason=summary
    onSubmit(data)
  }

  return <form onSubmit={submit}>
    <fieldset disabled={busy} className="grid min-w-0 gap-4">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">Next status <StatusBadge status={next}/></p>
      <label className="grid gap-2 text-xs">
        {resolving?'Resolution summary':'Update note (personnel only)'}
        <textarea value={note} onChange={event=>setNote(event.target.value)} required={resolving} maxLength={5000} rows={4} className={`${inputClass} w-full text-xs`} placeholder={resolving?'Document the resolution for the student…':'Record the next step…'}/>
      </label>
      <p className="-mt-2 text-xs leading-5 text-muted">{resolving?'The student can read this resolution.':'This optional note stays in the personnel history.'}</p>
      <Feedback error={error}/>
      <button className={actionPrimary}>{busy?'Saving…':statusActions[next]}</button>
    </fieldset>
  </form>
}
export function ConcernDetails({id,onBack,onChanged,onOpenReferral,backLabel='Back to concerns'}) {
  const {user}=useAuth(),notifications=useNotifications()
  const staff=user.role==='personnel'
  const details=useApiList(`/concerns/${id}`)
  const [historyPage,setHistoryPage]=useState(1),[messagePage,setMessagePage]=useState(1)
  const history=useApiList(`/concerns/${id}/history`,{page:historyPage}),messages=useApiList(`/concerns/${id}/messages`,{page:messagePage})
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reply,setReply]=useState(''),[confirmStatus,setConfirmStatus]=useState(null),[rejecting,setRejecting]=useState(false)
  const record=details.data?.id?details.data:null
  function refresh(){details.reload();history.reload();messages.reload();notifications.refresh();onChanged?.()}
  async function save(path,method,data){setBusy(true);setError('');setNotice('');try{await api(`/concerns/${id}/${path}`,{method,data:{updatedAt:record.updatedAt,...data}});setConfirmStatus(null);setNotice('Concern updated.');refresh()}catch(failure){setError(failure.message)}finally{setBusy(false)}}
  function updateStatus(data){if(['resolved','closed'].includes(data.status)){setError('');setConfirmStatus(data)}else save('status','PATCH',data)}
  async function send(event) {
    event.preventDefault()
    const message=reply.trim()
    if(!message){setError('Enter a reply.');return}
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api(`/concerns/${id}/messages`,{method:'POST',data:{message,visibility:'student_visible'}})
      setReply('')
      setMessagePage(1)
      setNotice('Reply sent.')
      refresh()
    } catch(failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }
  // Coordinators can open every historical referral. Personnel can open their own from Referrals.
  const canOpenReferralHistory = record?.permissions.coordinate && onOpenReferral
  const coordinating=record?.permissions.coordinate
  const openCase=record&&!['resolved','closed','rejected'].includes(record.status)
  const nextStatus=record&&nextStatusFor(record)
  const canAssign=coordinating&&['under_review','assigned','in_progress'].includes(record.status)
  const needsHandler=canAssign&&record.status==='under_review'
  const hasAttachments=record?.attachments.length>0
  const locked=busy||details.loading
  return <section>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-ink"><ArrowLeft size={15} aria-hidden="true"/>{backLabel}</button>
      {record&&<button type="button" onClick={refresh} disabled={locked} className="inline-flex min-h-11 items-center gap-2 text-sm text-muted enabled:hover:text-ink disabled:opacity-50"><RefreshCw size={15} aria-hidden="true"/>Refresh details</button>}
    </div>
    <Feedback loading={details.loading} error={details.error} reload={refresh}/>{!confirmStatus&&!staff&&<Feedback error={error} reload={refresh}/>}{notice&&<p role="status" className="mb-4 text-sm text-secondary">{notice}</p>}
    {record&&!details.error&&<>
      <header className="mb-5">
        <p className="mb-2 text-xs font-semibold tracking-wide text-muted [overflow-wrap:anywhere]">{record.referenceNumber}</p>
        <h1 className="text-[clamp(1.65rem,3.2vw,2.65rem)] leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">{record.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
          <StatusBadge status={record.status}/><span>Submitted {dateText(record.createdAt)}</span>
        </div>
      </header>
      {!coordinating&&<p className="mb-5 text-sm text-muted">{nextSteps[staff?'handler':'student'][record.status]}</p>}
      <div className={`grid min-w-0 grid-cols-1 border-y border-line bg-surface ${staff?'min-[1001px]:grid-cols-[minmax(0,1fr)_minmax(300px,350px)]':''} ${staff&&hasAttachments?'min-[1001px]:grid-rows-[auto_auto_auto_1fr]':'min-[1001px]:grid-rows-[auto_auto_1fr]'}`}>
        <section className="min-w-0 px-4 py-5 sm:px-7 sm:py-6" aria-label="Concern information">
          <dl className={`grid gap-x-5 gap-y-3 border-b border-line pb-5 text-sm ${staff?'grid-cols-3':'grid-cols-2'} max-[480px]:grid-cols-1`}>
            {record.studentName&&<div className="min-w-0"><dt className="text-xs text-muted">Student</dt><dd className="mt-1 font-medium [overflow-wrap:anywhere]">{record.studentName}</dd></div>}
            <div className="min-w-0"><dt className="text-xs text-muted">Category</dt><dd className="mt-1 font-medium [overflow-wrap:anywhere]">{record.categoryName}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-muted">Assigned to</dt><dd className="mt-1 font-medium [overflow-wrap:anywhere]">{record.handlerName||'Unassigned'}</dd></div>
          </dl>
          <h2 className="mt-5 mb-2 text-base font-semibold">{staff?'Concern description':'What you shared'}</h2><p className="max-w-prose leading-7 whitespace-pre-wrap text-secondary [overflow-wrap:anywhere]">{record.description}</p>
          {record.resolutionSummary&&<section className="mt-7 rounded-lg border border-line bg-canvas p-4"><h2 className="mb-2 text-[.8rem] font-semibold">Resolution</h2><p className="text-[.8rem] leading-7 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{record.resolutionSummary}</p>{record.resolvedAt&&<p className="mt-3 text-[.65rem] text-muted">Resolved {dateText(record.resolvedAt)}</p>}</section>}{record.closedAt&&<p className="mt-5 text-[.65rem] text-muted">Closed {dateText(record.closedAt)}</p>}
        </section>
        {staff&&<aside className="min-w-0 border-line px-4 py-5 sm:px-6 sm:py-6 max-[1000px]:border-t min-[1001px]:col-start-2 min-[1001px]:row-start-1 min-[1001px]:row-end-[-1] min-[1001px]:border-l" aria-labelledby="case-actions-heading">
          <h2 id="case-actions-heading" className="mb-4 text-base font-semibold">Case actions</h2>
          <Feedback error={error} reload={refresh}/>
          {nextStatus&&<div className="mb-5"><StatusEditor key={`${record.status}:${record.handlerId}`} next={nextStatus} busy={locked} onSubmit={updateStatus}/></div>}
          {/* During review, the handler picker is the primary action. */}
          {needsHandler&&<div className="mb-5"><h3 className="mb-3 text-sm font-medium">Assign Personnel</h3><AssignmentEditor key={record.categoryId} record={record} busy={locked} onSave={save}/></div>}
          {canAssign&&!needsHandler&&<ActionSection title="Reassign handler" icon={UsersRound} className="motion-disclosure-popup relative open:z-20"><AssignmentEditor key={`${record.status}:${record.handlerId}:${record.categoryId}`} record={record} busy={locked} onSave={save}/></ActionSection>}
          {record.pendingReferralId?<ActionSection title="Referral request" icon={Send}><button type="button" className={`${buttonClass} w-full`} onClick={()=>onOpenReferral?.(record.pendingReferralId)}>View pending referral</button></ActionSection>:record.permissions.isHandler&&['assigned','in_progress'].includes(record.status)&&<ActionSection title="Refer this concern" icon={Send}><ReferralRequest key={`${record.handlerId}:${record.categoryId}`} inline record={record} onBusyChange={setBusy} onSubmitted={()=>{setNotice('Referral requested. Your assignment remains active until coordinator approval.');refresh()}}/></ActionSection>}
          {record.permissions.coordinate&&openCase&&<ActionSection title="Correct category" icon={Shapes}><CategoryEditor key={record.categoryId} record={record} busy={locked} onSave={save}/></ActionSection>}
          {record.permissions.coordinate&&['submitted','under_review'].includes(record.status)&&!record.handlerName&&<ActionSection title="Reject concern" icon={ShieldX}><p className="mb-4 text-xs leading-6 text-muted">Decline an unsuitable submission with a documented reason visible to the student.</p><button type="button" className={`${buttonClass} w-full`} disabled={locked} onClick={()=>setRejecting(true)}>Reject concern</button></ActionSection>}
          {!nextStatus&&!canAssign&&!record.pendingReferralId&&(!openCase||!record.permissions.isHandler)&&<p className="text-sm text-muted">No case actions available.</p>}
        </aside>}
        {hasAttachments&&<section className="min-w-0 border-t border-line px-4 py-5 sm:px-7 sm:py-6" aria-labelledby="case-attachments-heading">
          <h2 id="case-attachments-heading" className="mb-3 text-base font-semibold">Attachments</h2>
          <ul className="grid min-w-0 gap-4">{record.attachments.map(file=><li key={file.id} className="min-w-0"><ConcernAttachment file={file}/></li>)}</ul>
        </section>}
        <section className="min-w-0 border-t border-line px-4 py-5 sm:px-7 sm:py-6" aria-labelledby="case-conversation-heading"><header className="mb-3"><h2 id="case-conversation-heading" className="text-base font-semibold">{staff?'Student conversation':'Conversation'}</h2></header><div><Feedback {...messages} reload={messages.reload}/>{!messages.loading&&!messages.error&&!messages.data.length&&<p className="text-sm text-muted">No messages yet.</p>}<ol className="grid gap-3">{!messages.loading&&[...messages.data].reverse().map(message=><li key={message.id} className={`border-b border-line px-2 py-3 ${message.visibility==='internal'?'bg-canvas':''}`}><div className="flex flex-wrap justify-between gap-2 text-[.65rem]"><strong>{message.senderName}</strong><span className="text-muted">{dateText(message.createdAt)}</span></div>{message.visibility==='internal'&&<p className="mt-2 text-[.65rem] font-semibold text-secondary">Internal note · hidden from student</p>}<p className="mt-3 text-[.8rem] leading-7 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{message.message}</p></li>)}</ol>{messages.pagination.total>messages.pagination.pageSize&&<Pagination {...messages} page={messagePage} onPage={setMessagePage}/>}
          {record.permissions.reply&&<form onSubmit={send} className="mt-5 border-t border-line pt-5">
            <fieldset disabled={locked} className="grid min-w-0 gap-4">
              <label className="grid gap-2 text-xs">{staff?'Reply to student':'Reply'}
                <textarea value={reply} onChange={event=>setReply(event.target.value)} required maxLength={5000} rows={4} className={inputClass}/>
              </label>
              <button className={`${primaryClass} justify-self-start text-xs`} disabled={!reply.trim()}>{busy?'Sending…':'Send reply'}</button>
              {!reply.trim()&&<p className="text-xs text-muted">Enter a reply to send it.</p>}
            </fieldset>
          </form>}
          {!record.permissions.reply&&<p className="mt-5 text-xs text-muted">{statusText(record.status)} concerns are read-only.</p>}
        </div></section>
        <section className="min-w-0 border-t border-line px-4 py-5 sm:px-7 sm:py-6" aria-labelledby="case-history-heading"><header className="mb-4"><h2 id="case-history-heading" className="text-base font-semibold">Concern history</h2></header><div><Feedback {...history} reload={history.reload}/><ol className="grid gap-5">{!history.loading&&history.data.map(event=><li key={event.id} className="border-l-2 border-line pl-4"><h3 className="text-xs font-semibold">{event.kind==='status'?statusText(event.newStatus):statusText(event.action)}</h3><p className="mt-1 text-[.65rem] text-muted">{dateText(event.createdAt)}</p>{event.reason&&<p className="mt-2 text-[.8rem] leading-6 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{event.reason}</p>}{event.details&&<div className="mt-2 text-xs leading-6 text-muted">{event.details.handlerName&&<p>{event.details.previousHandlerName?`${event.details.previousHandlerName} → `:''}{event.details.handlerName}</p>}{event.details.categoryName&&<p>{event.details.previousCategoryName} → {event.details.categoryName}</p>}{event.details.reason&&<p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{event.details.reason}</p>}{event.details.referralId&&canOpenReferralHistory&&<button type="button" onClick={()=>onOpenReferral(event.details.referralId)} className="mt-2 text-secondary underline">View referral</button>}</div>}</li>)}</ol>{history.pagination.total>history.pagination.pageSize&&<Pagination {...history} page={historyPage} onPage={setHistoryPage}/>}</div></section>
      </div>
      {rejecting&&<RejectConcernDialog id={id} onClose={()=>setRejecting(false)} onRejected={()=>{setRejecting(false);setNotice('Concern rejected. The student can read the reason in the history.');refresh()}}/>}
      {confirmStatus&&<Modal title={confirmStatus.status==='resolved'?'Resolve concern?':'Close concern?'} busy={busy} onClose={()=>setConfirmStatus(null)}><Feedback error={error}/><p className="text-sm leading-7">{confirmStatus.status==='resolved'?'The student will see the resolution. The conversation becomes read-only, and a coordinator can close the concern.':'Closing this concern is permanent.'}</p>{confirmStatus.resolutionSummary&&<p className="mt-4 rounded-lg bg-canvas p-4 text-sm leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]">{confirmStatus.resolutionSummary}</p>}<div className="mt-5 flex justify-end gap-3"><button type="button" className={buttonClass} disabled={busy} onClick={()=>setConfirmStatus(null)}>Back</button><button type="button" className={primaryClass} disabled={busy} onClick={()=>save('status','PATCH',confirmStatus)}>{busy?'Saving…':confirmStatus.status==='resolved'?'Confirm resolution':'Confirm closure'}</button></div></Modal>}
    </>}
  </section>
}
