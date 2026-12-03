import { useState } from 'react'
import { ArrowLeft,RefreshCw,UsersRound,Send,Shapes,ShieldX,Plus,Minus,MessageCircle } from 'lucide-react'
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

const box='min-w-0 rounded-xl border border-line bg-white'
const actionPrimary='min-h-11 w-full rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-hover disabled:opacity-50'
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
  coordinator: {
    submitted: 'Start the review, or reject the concern with a reason.',
    under_review: 'Assign an eligible handler, or reject the concern with a reason.',
    assigned: 'Only the assigned handler can start work.',
    in_progress: 'Only the assigned handler can record a resolution.',
    resolved: 'Review the resolution and close the concern.',
    closed: 'The concern is closed and read-only.',
    rejected: 'The concern was rejected and is read-only.',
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

function AssignmentEditor({ record, busy, onSave }) {
  const [filters,setFilters]=useState({page:1,search:''}),[selected,setSelected]=useState(null),[reason,setReason]=useState(''),[confirm,setConfirm]=useState(false)
  const choices=useApiList(`/concerns/${record.id}/eligible-personnel`,filters)
  if(confirm)return <div><p className="text-sm leading-7">{record.handlerName?'Reassign':'Assign'} this concern to <strong>{selected.fullName}</strong>? {record.handlerName&&'The previous handler will lose case access.'}</p>{reason&&<p className="mt-3 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{reason}</p>}<div className="mt-5 flex flex-wrap justify-end gap-3"><button className={buttonClass} disabled={busy} onClick={()=>setConfirm(false)}>Back</button><button className={primaryClass} disabled={busy} onClick={()=>onSave('assignments','POST',{assignedTo:selected.id,...(reason.trim()?{reason:reason.trim()}:{})})}>{busy?'Saving…':'Confirm assignment'}</button></div></div>
  return <div>
    <form className="mb-4 flex flex-wrap gap-2" onSubmit={event=>{event.preventDefault();setFilters({page:1,search:new FormData(event.currentTarget).get('search').trim()})}}><input name="search" aria-label="Search eligible personnel" maxLength={200} placeholder="Search eligible personnel" className={`${inputClass} flex-1`} /><button className={buttonClass}>Search</button></form>
    <Feedback {...choices} reload={choices.reload}/>
    <form onSubmit={event=>{event.preventDefault();setConfirm(true)}}>
      <fieldset disabled={busy} className="grid gap-3"><legend className="mb-3 text-sm font-semibold">Eligible personnel</legend>{choices.data.map(person=><label key={person.id} className="flex items-center gap-3 rounded-lg border border-line p-3 text-sm"><input type="radio" name="assignee" checked={selected?.id===person.id} onChange={()=>setSelected(person)} disabled={person.id===record.handlerId} className="accent-brand"/>{person.fullName}{person.id===record.handlerId&&<span className="text-xs text-muted">Current handler</span>}</label>)}</fieldset>
      {!choices.loading&&!choices.error&&choices.pagination.total===0&&<p className="my-3 text-sm leading-6 text-muted">No eligible personnel are available. An administrator must configure active personnel and category eligibility in Users &amp; access.</p>}
      <Pagination {...choices} page={filters.page} onPage={page=>setFilters(previous=>({...previous,page}))}/>
      {selected&&<p className="mt-3 text-sm">Selected: <strong>{selected.fullName}</strong></p>}
      <label className="mt-4 grid gap-2 text-sm">{record.handlerName?'Reassignment reason':'Assignment note (optional)'}<textarea value={reason} onChange={event=>setReason(event.target.value)} required={!!record.handlerName} maxLength={5000} rows={3} className={inputClass}/></label>
      <button className={`${primaryClass} mt-5`} disabled={busy||!selected||!!record.handlerName&&!reason.trim()}>Review assignment</button>
      {(!selected || (record.handlerName && !reason.trim())) && <p className="mt-2 text-xs text-muted">{!selected ? 'Select an eligible handler to continue.' : 'Enter a reason before reassigning.'}</p>}
    </form>
  </div>
}
function CategoryEditor({ record, busy, onSave }) {
  const choices=useApiList('/categories')
  return <form onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);onSave('category','PATCH',{categoryId:data.get('categoryId'),reason:data.get('reason').trim()})}}><fieldset disabled={busy} className="grid gap-4"><label className="grid gap-2 text-sm">Category<select name="categoryId" defaultValue="" required className={inputClass}><option value="">Select an active category</option>{choices.data.filter(item=>item.id!==record.categoryId).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><Feedback {...choices} reload={choices.reload}/><label className="grid gap-2 text-sm">Reason<textarea name="reason" required maxLength={5000} rows={3} className={inputClass}/></label><p className="text-xs leading-6 text-muted">The current handler must be eligible for the new category. This reason is visible only to authorized personnel.</p><button className={primaryClass} disabled={choices.loading||!!choices.error}>Save category correction</button></fieldset></form>
}

function ActionSection({title,icon:Icon,expanded=false,children}) {
  return <details open={expanded} className="motion-disclosure group border-t border-line"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-xs font-medium hover:bg-canvas [&::-webkit-details-marker]:hidden"><span className="flex min-w-0 items-center gap-3"><Icon size={15} className="shrink-0 text-quiet" aria-hidden="true"/>{title}</span><Plus size={13} className="shrink-0 text-quiet group-open:hidden" aria-hidden="true"/><Minus size={13} className="hidden shrink-0 text-quiet group-open:block" aria-hidden="true"/></summary><div className="min-w-0 px-5 pb-5">{children}</div></details>
}
function StatusEditor({record,busy,onSubmit}) {
  const choices=[]
  if(record.permissions.coordinate&&record.status==='submitted')choices.push('under_review')
  if(record.permissions.isHandler&&record.status==='assigned')choices.push('in_progress')
  if(record.permissions.isHandler&&record.status==='in_progress')choices.push('resolved')
  if(record.permissions.coordinate&&record.status==='resolved')choices.push('closed')
  const [next,setNext]=useState(choices[0]||''),[note,setNote]=useState(''),[error,setError]=useState('')
  if(!choices.length)return <p className="text-xs leading-6 text-muted">{['closed','rejected'].includes(record.status)?'This concern is read-only.':record.status==='resolved'?'A coordinator can formally close this resolved concern.':record.status==='under_review'?'Choose responsible personnel in the assignment section below.':record.status==='assigned'?'Only the assigned handler can start work.':'Only the assigned handler can resolve the concern.'}</p>
  function submit(event){event.preventDefault();setError('');if(next==='resolved'&&!note.trim()){setError('Enter a resolution summary.');return}onSubmit({status:next,...(next==='resolved'?{resolutionSummary:note.trim()}:note.trim()?{reason:note.trim()}:{})})}
  return <form onSubmit={submit}><fieldset disabled={busy} className="grid min-w-0 gap-4"><label className="grid gap-2 text-xs">Next status<select value={next} onChange={event=>setNext(event.target.value)} className={`${inputClass} w-full text-xs`}>{choices.map(status=><option key={status} value={status}>{statusText(status)}</option>)}</select></label><p className="-mt-2 text-[.62rem] leading-5 text-muted">Choose the status update for this concern.</p><label className="grid gap-2 text-xs">{next==='resolved'?'Resolution summary':'Update note (personnel only)'}<textarea value={note} onChange={event=>setNote(event.target.value)} required={next==='resolved'} maxLength={5000} rows={4} className={`${inputClass} w-full text-xs`} placeholder={next==='resolved'?'Document the resolution for the student…':'Record the next step…'}/></label><p className="-mt-2 text-[.62rem] leading-5 text-muted">{next==='resolved'?'The student can read this resolution.':'This optional note stays in the personnel history.'}</p><Feedback error={error}/><button className={actionPrimary}>{busy?'Saving…':statusActions[next]}</button></fieldset></form>
}
export function ConcernDetails({id,onBack,onChanged,onOpenReferral,backLabel='Back to concerns'}) {
  const {user}=useAuth(),notifications=useNotifications()
  const staff=user.role==='personnel'
  const details=useApiList(`/concerns/${id}`)
  const [historyPage,setHistoryPage]=useState(1),[messagePage,setMessagePage]=useState(1)
  const history=useApiList(`/concerns/${id}/history`,{page:historyPage}),messages=useApiList(`/concerns/${id}/messages`,{page:messagePage})
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reply,setReply]=useState(''),[visibility,setVisibility]=useState('student_visible'),[confirmStatus,setConfirmStatus]=useState(null),[rejecting,setRejecting]=useState(false)
  const record=details.data?.id?details.data:null
  function refresh(){details.reload();history.reload();messages.reload();notifications.refresh();onChanged?.()}
  async function save(path,method,data){setBusy(true);setError('');setNotice('');try{await api(`/concerns/${id}/${path}`,{method,data:{updatedAt:record.updatedAt,...data}});setConfirmStatus(null);setNotice('Concern updated.');refresh()}catch(failure){setError(failure.message)}finally{setBusy(false)}}
  function updateStatus(data){if(['resolved','closed'].includes(data.status)){setError('');setConfirmStatus(data)}else save('status','PATCH',data)}
  async function send(event){event.preventDefault();if(!reply.trim()){setError('Enter a message.');return}setBusy(true);setError('');setNotice('');try{await api(`/concerns/${id}/messages`,{method:'POST',data:{message:reply.trim(),visibility}});setReply('');setMessagePage(1);setNotice(visibility==='internal'?'Internal note saved.':'Response saved.');refresh()}catch(failure){setError(failure.message)}finally{setBusy(false)}}
  // Coordinators can open every historical referral. Personnel can open their own from Referrals.
  const canOpenReferralHistory = record?.permissions.coordinate && onOpenReferral
  const nextStepRole = !staff ? 'student' : record?.permissions.coordinate
    && !(record.permissions.isHandler && ['assigned','in_progress'].includes(record.status)) ? 'coordinator' : 'handler'
  const openCase=record&&!['resolved','closed','rejected'].includes(record.status)
  const locked=busy||details.loading
  return <section>
    <button type="button" onClick={onBack} className="mb-6 inline-flex min-h-8 items-center gap-2 text-xs text-muted hover:text-secondary hover:underline"><ArrowLeft size={13} aria-hidden="true"/>{backLabel}</button>
    <Feedback loading={details.loading} error={details.error} reload={refresh}/>{!confirmStatus&&!staff&&<Feedback error={error} reload={refresh}/>}{notice&&<p role="status" className="mb-4 text-sm text-secondary">{notice}</p>}
    {record&&!details.error&&<>
      <header className="mb-7 flex flex-wrap items-start justify-between gap-4"><div className="min-w-0 flex-1"><p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[.65rem] text-muted"><span>{record.referenceNumber}</span><span>Submitted {dateText(record.createdAt)}</span></p><h1 className="font-sans font-semibold text-[clamp(1.85rem,2.8vw,2.25rem)] leading-tight [overflow-wrap:anywhere]">{record.title}</h1><p className="mt-3 text-[.8rem] leading-6 text-muted">{record.studentName?`Submitted by ${record.studentName}.`:'Follow the responses and progress of your concern.'}</p></div><div className="pt-3"><StatusBadge status={record.status}/></div></header>
      <p className="mb-5 text-sm text-muted"><strong>What happens next.</strong> {nextSteps[nextStepRole][record.status]}</p>
      <div className={`grid min-w-0 items-start gap-6 ${staff?'grid-cols-[minmax(0,2.2fr)_minmax(280px,1fr)] max-[1000px]:grid-cols-1':'grid-cols-1'}`}>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 max-[1000px]:contents">
          <section className={`${box} px-[clamp(20px,3vw,30px)] py-7 max-[1000px]:order-1`} aria-label="Concern information">
            <dl className={`grid gap-x-6 gap-y-5 border-b border-line pb-6 text-xs ${staff?'grid-cols-3':'grid-cols-2'} max-[480px]:grid-cols-1`}>
              {record.studentName&&<div className="min-w-0"><dt className="text-[.6rem] tracking-[.08em] text-muted uppercase">Student</dt><dd className="mt-2 leading-6 [overflow-wrap:anywhere]">{record.studentName}</dd></div>}
              <div className="min-w-0"><dt className="text-[.6rem] tracking-[.08em] text-muted uppercase">Category</dt><dd className="mt-2 leading-6 [overflow-wrap:anywhere]">{record.categoryName}</dd></div><div className="min-w-0"><dt className="text-[.6rem] tracking-[.08em] text-muted uppercase">Assigned to</dt><dd className="mt-2 leading-6 [overflow-wrap:anywhere]">{record.handlerName}</dd></div>
            </dl>
            <h2 className="mt-6 mb-3 text-[.8rem] font-semibold">{staff?'What the student shared':'What you shared'}</h2><p className="text-[.8rem] leading-7 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{record.description}</p>
            <h2 className="mt-7 mb-3 text-[.8rem] font-semibold">Supporting attachments</h2><ul className="grid min-w-0 gap-4">{record.attachments.map(file=><li key={file.id} className="min-w-0"><ConcernAttachment file={file}/></li>)}</ul>
            {record.resolutionSummary&&<section className="mt-7 rounded-lg border border-line bg-canvas p-4"><h2 className="mb-2 text-[.8rem] font-semibold">Resolution</h2><p className="text-[.8rem] leading-7 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{record.resolutionSummary}</p>{record.resolvedAt&&<p className="mt-3 text-[.65rem] text-muted">Resolved {dateText(record.resolvedAt)}</p>}</section>}{record.closedAt&&<p className="mt-5 text-[.65rem] text-muted">Closed {dateText(record.closedAt)}</p>}
          </section>
          <section className={`${box} max-[1000px]:order-3`} aria-labelledby="case-conversation-heading"><header className="flex items-center justify-between gap-3 border-b border-line px-6 py-5"><h2 id="case-conversation-heading" className="text-[.9rem] font-semibold">{staff?'Student conversation':'Conversation'}</h2><MessageCircle size={16} className="text-quiet" aria-hidden="true"/></header><div className="p-6"><Feedback {...messages} reload={messages.reload}/><ol className="grid gap-4">{!messages.loading&&[...messages.data].reverse().map(message=><li key={message.id} className={`rounded-lg border p-4 ${message.visibility==='internal'?'border-dashed border-field bg-canvas':'border-line bg-canvas'}`}><div className="flex flex-wrap justify-between gap-2 text-[.65rem]"><strong>{message.senderName}</strong><span className="text-muted">{dateText(message.createdAt)}</span></div>{message.visibility==='internal'&&<p className="mt-2 text-[.65rem] font-semibold text-secondary">Internal note · hidden from student</p>}<p className="mt-3 text-[.8rem] leading-7 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{message.message}</p></li>)}</ol><Pagination {...messages} page={messagePage} onPage={setMessagePage}/>
            {record.permissions.reply&&<form onSubmit={send} className="mt-5 border-t border-line pt-5"><fieldset disabled={locked} className="grid min-w-0 gap-4">{record.permissions.staffNote&&<label className="grid gap-2 text-xs">Visibility<select value={visibility} onChange={event=>setVisibility(event.target.value)} className={inputClass}><option value="student_visible">Public response · visible to student</option><option value="internal">Internal note · personnel only</option></select></label>}<label className="grid gap-2 text-xs">{visibility==='internal'?'Internal note':'Reply'}<textarea value={reply} onChange={event=>setReply(event.target.value)} required maxLength={5000} rows={4} className={inputClass}/></label><button className={`${primaryClass} justify-self-start text-xs`} disabled={!reply.trim()}>{busy?'Saving…':visibility==='internal'?'Save internal note':'Send reply'}</button>{!reply.trim()&&<p className="text-xs text-muted">{visibility==='internal'?'Enter an internal note to save it.':'Enter a reply to send it.'}</p>}</fieldset></form>}
            {!record.permissions.reply&&<p className="mt-5 text-xs text-muted">{statusText(record.status)} concerns are read-only.</p>}
          </div></section>
          <section className={`${box} max-[1000px]:order-4`} aria-labelledby="case-history-heading"><header className="border-b border-line px-6 py-5"><h2 id="case-history-heading" className="text-[.9rem] font-semibold">Concern history</h2></header><div className="p-6"><Feedback {...history} reload={history.reload}/><ol className="grid gap-5">{!history.loading&&history.data.map(event=><li key={event.id} className="border-l-2 border-line pl-4"><h3 className="text-xs font-semibold">{event.kind==='status'?statusText(event.newStatus):statusText(event.action)}</h3><p className="mt-1 text-[.65rem] text-muted">{dateText(event.createdAt)}</p>{event.reason&&<p className="mt-2 text-[.8rem] leading-6 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{event.reason}</p>}{event.details&&<div className="mt-2 text-xs leading-6 text-muted">{event.details.handlerName&&<p>{event.details.previousHandlerName?`${event.details.previousHandlerName} → `:''}{event.details.handlerName}</p>}{event.details.categoryName&&<p>{event.details.previousCategoryName} → {event.details.categoryName}</p>}{event.details.reason&&<p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{event.details.reason}</p>}{event.details.referralId&&canOpenReferralHistory&&<button type="button" onClick={()=>onOpenReferral(event.details.referralId)} className="mt-2 text-secondary underline">View referral</button>}</div>}</li>)}</ol><Pagination {...history} page={historyPage} onPage={setHistoryPage}/></div></section>
        </div>
        {staff&&<aside className={`${box} overflow-hidden max-[1000px]:order-2`} aria-labelledby="case-actions-heading"><header className="px-5 py-5"><h2 id="case-actions-heading" className="text-[.9rem] font-semibold">Coordinate next steps</h2><p className="mt-2 text-[.67rem] leading-5 text-muted">Review progress and choose the next step.</p></header><div className="px-5"><Feedback error={error} reload={refresh}/></div>
          <ActionSection title="Update status" icon={RefreshCw} expanded><StatusEditor key={`${record.status}:${record.handlerId}`} record={record} busy={locked} onSubmit={updateStatus}/></ActionSection>
          {record.permissions.coordinate&&['under_review','assigned','in_progress'].includes(record.status)&&<ActionSection title="Assign responsibility" icon={UsersRound}><AssignmentEditor key={`${record.status}:${record.handlerId}:${record.categoryId}`} record={record} busy={locked} onSave={save}/></ActionSection>}
          {record.pendingReferralId?<ActionSection title="Referral request" icon={Send}><button type="button" className={`${buttonClass} w-full`} onClick={()=>onOpenReferral?.(record.pendingReferralId)}>View pending referral</button></ActionSection>:record.permissions.isHandler&&['assigned','in_progress'].includes(record.status)&&<ActionSection title="Refer this concern" icon={Send}><ReferralRequest key={`${record.handlerId}:${record.categoryId}`} inline record={record} onBusyChange={setBusy} onSubmitted={()=>{setNotice('Referral requested. Your assignment remains active until coordinator approval.');refresh()}}/></ActionSection>}
          {record.permissions.coordinate&&openCase&&<ActionSection title="Correct category" icon={Shapes}><CategoryEditor key={record.categoryId} record={record} busy={locked} onSave={save}/></ActionSection>}
          {record.permissions.coordinate&&['submitted','under_review'].includes(record.status)&&!record.handlerName&&<ActionSection title="Reject concern" icon={ShieldX}><p className="mb-4 text-xs leading-6 text-muted">Decline an unsuitable submission with a documented reason visible to the student.</p><button type="button" className={`${buttonClass} w-full`} disabled={locked} onClick={()=>setRejecting(true)}>Reject concern</button></ActionSection>}
          <footer className="border-t border-line p-5"><button type="button" className={`${buttonClass} w-full gap-2 text-xs`} disabled={locked} onClick={refresh}><RefreshCw size={13} aria-hidden="true"/>Refresh details</button></footer>
        </aside>}
      </div>
      {!staff&&<button type="button" className={`${buttonClass} mt-5 text-xs`} disabled={locked} onClick={refresh}>Refresh details</button>}
      {rejecting&&<RejectConcernDialog id={id} onClose={()=>setRejecting(false)} onRejected={()=>{setRejecting(false);setNotice('Concern rejected. The student can read the reason in the history.');refresh()}}/>}
      {confirmStatus&&<Modal title={confirmStatus.status==='resolved'?'Resolve concern?':'Close concern?'} busy={busy} onClose={()=>setConfirmStatus(null)}><Feedback error={error}/><p className="text-sm leading-7">{confirmStatus.status==='resolved'?'The student will see the resolution. The conversation becomes read-only, and a coordinator can close the concern.':'Closing this concern is permanent.'}</p>{confirmStatus.resolutionSummary&&<p className="mt-4 rounded-lg bg-canvas p-4 text-sm leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]">{confirmStatus.resolutionSummary}</p>}<div className="mt-5 flex justify-end gap-3"><button type="button" className={buttonClass} disabled={busy} onClick={()=>setConfirmStatus(null)}>Back</button><button type="button" className={primaryClass} disabled={busy} onClick={()=>save('status','PATCH',confirmStatus)}>{busy?'Saving…':confirmStatus.status==='resolved'?'Confirm resolution':'Confirm closure'}</button></div></Modal>}
    </>}
  </section>
}
