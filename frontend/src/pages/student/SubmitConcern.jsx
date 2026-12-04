import { useEffect, useState } from 'react'
import { useAuth } from '../../context/authContext.js'
import { api } from '../../services/api.js'
import { draftStore } from '../../services/drafts.js'
import { useApiList } from '../../hooks/useApiList.js'
import { ModuleTitle,Feedback,Modal,inputClass,buttonClass,primaryClass,dateText } from '../../components/ModuleUI.jsx'
const empty=()=>({id:crypto.randomUUID(),title:'',categoryId:'',facultyPersonnelId:'',description:'',isAnonymous:false,version:0})

function FacultyPicker({categoryId,value,onChange}) {
 const roster=useApiList('/categories',{facultyPersonnelFor:categoryId})
 const missing=value&&!roster.data.some(person=>person.id===value)

 return <div>
  <label className="grid gap-2 text-sm font-semibold">Faculty member (optional)
   <select value={value} onChange={event=>onChange(event.target.value)} disabled={!value&&(roster.loading||!!roster.error)} className={inputClass}>
    <option value="">Select a faculty member</option>
    {missing&&<option value={value} disabled>{roster.loading?'Checking saved faculty selection…':'Saved selection is unavailable'}</option>}
    {roster.data.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}
   </select>
  </label>
  <Feedback {...roster} reload={roster.reload}/>
  {!roster.loading&&!roster.error&&!roster.data.length&&<p className="mt-2 text-sm text-muted">No faculty members are listed. You can include a name in the description.</p>}
 </div>
}

export function SubmitConcern({onDirtyChange,onView,active}) {
 const {user}=useAuth()
 const categories=useApiList('/categories')
 const settings=useApiList('/settings',{},active)
 const [form,setForm]=useState(empty),[drafts,setDrafts]=useState([]),[files,setFiles]=useState([]),[fileKey,setFileKey]=useState(0)
 const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(false),[discard,setDiscard]=useState(null),[receipt,setReceipt]=useState(null)
 function store(){return draftStore(window.localStorage,user.id)}
 function refresh(){setDrafts(store().list().sort((a,b)=>b.savedAt.localeCompare(a.savedAt)))}
 useEffect(()=>{try{refresh()}catch(failure){setError(failure.message)}const changed=event=>{if(event.key===`safespeak:concern-drafts:v1:${user.id}`){try{refresh()}catch(failure){setError(failure.message)}}};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed)},[user.id])
 useEffect(()=>{onDirtyChange(dirty)},[dirty,onDirtyChange])
 useEffect(()=>{if(!dirty)return;const warn=event=>{event.preventDefault();event.returnValue=''};const signOut=event=>{if(!window.confirm('Sign out and discard unsaved concern edits? Save a browser draft first if you want to keep the text.'))event.preventDefault()};window.addEventListener('beforeunload',warn);window.addEventListener('safespeak:before-signout',signOut);return()=>{window.removeEventListener('beforeunload',warn);window.removeEventListener('safespeak:before-signout',signOut)}},[dirty])
 function update(field,value) {
  setForm(previous=>({...previous,[field]:value,...(field==='categoryId'&&value!==previous.categoryId?{facultyPersonnelId:''}:{})}))
  setDirty(true)
  setNotice('')
  setError('')
 }
 function open(draft){if(dirty&&!window.confirm('Discard unsaved form edits and open this draft?'))return;setForm(draft);setFiles([]);setFileKey(value=>value+1);setDirty(false);setError('');setNotice('Draft opened. Select any attachments again.');setReceipt(null)}
 function newDraft(){if(dirty&&!window.confirm('Discard unsaved form edits and start a new concern?'))return;setForm(empty());setFiles([]);setFileKey(value=>value+1);setDirty(false);setReceipt(null);setNotice('');setError('')}
 function saveDraft(){setError('');try{const saved=store().save(form,form.version);setForm(saved);refresh();setDirty(false);setNotice('Draft text saved in this browser. Attachments are not saved.')}catch(failure){setError(`Draft was not saved. ${failure.message}`)}}
 function selectFiles(event){const selected=Array.from(event.target.files);if(selected.length>3||selected.some(file=>file.size===0||file.size>5*1024*1024||!['application/pdf','image/jpeg','image/png'].includes(file.type))){setError('Select at most 3 PDF, JPEG, or PNG files, up to 5 MB each.');event.target.value='';setFiles([]);return}setFiles(selected);setDirty(true);setError('')}
 async function submit(){setBusy(true);setError('');setNotice('');try{const data=new FormData();data.set('clientSubmissionId',form.id);data.set('title',form.title);data.set('categoryId',form.categoryId);data.set('description',form.description);data.set('isAnonymous',String(form.isAnonymous===true));if(isFaculty&&form.facultyPersonnelId)data.set('facultyPersonnelId',form.facultyPersonnelId);files.forEach(file=>data.append('attachments',file));const result=await api('/concerns',{method:'POST',data});setReceipt(result.data);setDirty(false);setFiles([]);setConfirm(false);try{const current=store().list().find(draft=>draft.id===form.id);if(current&&current.version===form.version)store().remove(form.id,form.version);refresh()}catch(failure){setNotice(`Your concern was submitted, but the local draft could not be removed: ${failure.message}`)}}catch(failure){setError(failure.message);if(failure.status===409)settings.reload();setConfirm(false)}finally{setBusy(false)}}
 function removeDraft(){try{store().remove(discard.id,discard.version);refresh();if(form.id===discard.id){setForm(empty());setFiles([]);setFileKey(value=>value+1);setDirty(false)}setDiscard(null);setNotice('Draft discarded.')}catch(failure){setError(failure.message);setDiscard(null)}}
 const activeCategory=categories.data.find(category=>category.id===form.categoryId)
 const isFaculty=activeCategory?.name.trim().toLowerCase()==='faculty'
 return <section><ModuleTitle>Submit a concern</ModuleTitle><p className="mb-6 text-sm leading-6 text-muted">Share what happened and the support you need. Draft text stays in this browser; attachments must be selected again when a draft is reopened.</p><Feedback error={error}/><Feedback loading={settings.loading} error={settings.error} reload={settings.reload}/>{!settings.loading&&!settings.error&&settings.data.acceptSubmissions===false&&<p role="status" className="mb-5 rounded-lg border border-line bg-subtle p-4 text-sm leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]">Submissions are temporarily closed. {settings.data.closedMessage}</p>}{notice&&<p role="status" className="mb-4 rounded-lg bg-subtle p-3 text-sm text-muted">{notice}</p>}
  {receipt?<section className="motion-notice rounded-xl border border-line bg-white p-6"><h2 className="text-xl font-semibold">Concern submitted</h2><dl className="my-5 grid gap-2 text-sm"><dt className="font-semibold">Reference number</dt><dd>{receipt.referenceNumber}</dd><dt className="font-semibold">Identity shown to staff</dt><dd>{form.isAnonymous?'Anonymous student':'Your name'}</dd><dt className="font-semibold">Status</dt><dd>Submitted</dd><dt className="font-semibold">Submitted</dt><dd>{dateText(receipt.createdAt)}</dd></dl><p className="mb-5 text-sm text-muted">Keep your reference number. Your concern is awaiting coordinator intake.</p><div className="flex flex-wrap gap-3"><button type="button" className={primaryClass} onClick={()=>onView(receipt.id)}>View concern</button><button type="button" className={buttonClass} onClick={newDraft}>Start another concern</button></div></section>:<form onSubmit={event=>{event.preventDefault();if(!form.title.trim()||!form.description.trim()){setError('Enter a title and description.');return}setConfirm(true)}} className="grid gap-5 rounded-xl border border-line bg-white p-[clamp(18px,3vw,28px)]"><fieldset disabled={busy} className="grid min-w-0 gap-5">
  <label className="grid gap-2 text-sm font-semibold">Title<input value={form.title} onChange={event=>update('title',event.target.value)} required maxLength={200} className={inputClass}/></label>
  <label className="grid gap-2 text-sm font-semibold">Category<select value={form.categoryId} onChange={event=>update('categoryId',event.target.value)} required disabled={categories.loading||!!categories.error} className={inputClass}><option value="">Select category</option>{form.categoryId&&!activeCategory&&<option value={form.categoryId} disabled>Previous category is no longer active — choose another</option>}{categories.data.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label><Feedback loading={categories.loading} error={categories.error} reload={categories.reload}/>{!categories.loading&&!categories.error&&categories.data.length===0&&<p role="status" className="text-sm text-danger">No categories are active. Submission is unavailable until an administrator activates a category. You can still save a draft.</p>}
  {isFaculty&&<FacultyPicker key={form.categoryId} categoryId={form.categoryId} value={form.facultyPersonnelId||''} onChange={value=>update('facultyPersonnelId',value)}/>}
  <label className="grid gap-2 text-sm font-semibold">Description<textarea value={form.description} onChange={event=>update('description',event.target.value)} required maxLength={5000} rows={8} className={inputClass}/></label>
  <fieldset className="min-w-0">
    <legend className="mb-2 text-sm font-semibold">Identity shown to staff</legend>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm has-checked:border-brand">
        <input type="radio" name="submission-identity" checked={!form.isAnonymous} onChange={()=>update('isAnonymous',false)} className="accent-brand"/>Use my real name
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm has-checked:border-brand">
        <input type="radio" name="submission-identity" checked={form.isAnonymous===true} onChange={()=>update('isAnonymous',true)} className="accent-brand" aria-describedby={form.isAnonymous?'anonymous-submission-info':undefined}/>Submit anonymously
      </label>
    </div>
    {form.isAnonymous&&<p id="anonymous-submission-info" className="mt-2 text-sm leading-6 text-muted">Reviewers and handlers see <strong>Anonymous student</strong>. Your account stays linked for tracking and administrator audit logs. Leave identifying details out of your text and check your attachments for names or other identifying information.</p>}
  </fieldset>
  <label className="grid gap-2 text-sm font-semibold">Attachments (optional)<input key={fileKey} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={selectFiles} className="min-w-0 text-sm file:mr-3 file:rounded-lg file:border file:border-field file:px-3 file:py-2"/><span className="text-xs font-normal leading-6 text-muted">PDF, JPEG, or PNG. Up to 3 files, 5 MB each. Files are uploaded only when you submit.</span></label>{files.length>0&&<ul className="grid gap-1 text-xs text-muted">{files.map((file,index)=><li key={index} className="[overflow-wrap:anywhere]">{file.name}</li>)}</ul>}
  {form.savedAt&&<p className="text-xs text-muted">Draft saved {dateText(form.savedAt)}</p>}
  <div className="flex flex-wrap justify-between gap-3"><div className="flex flex-wrap gap-3"><button type="button" className={buttonClass} onClick={saveDraft}>Save draft</button><button type="button" className={buttonClass} onClick={newDraft}>New concern</button></div><button className={primaryClass} disabled={busy||!activeCategory||categories.loading||!!categories.error||settings.loading||!!settings.error||settings.data.acceptSubmissions===false}>Submit concern</button></div>
  </fieldset></form>}
  <section className="mt-7 rounded-xl border border-line bg-white p-5" aria-labelledby="saved-drafts-heading"><h2 id="saved-drafts-heading" className="mb-4 font-semibold">Saved drafts in this browser</h2><ul className="divide-y divide-line">{drafts.map(draft=><li key={draft.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="text-sm [overflow-wrap:anywhere]">{draft.title||'Untitled concern'}</p><p className="mt-1 text-xs text-muted">{dateText(draft.savedAt)}</p></div><div className="flex gap-2"><button type="button" className={buttonClass} onClick={()=>open(draft)}>Open<span className="sr-only"> {draft.title}</span></button><button type="button" className={buttonClass} onClick={()=>setDiscard(draft)}>Discard<span className="sr-only"> {draft.title}</span></button></div></li>)}</ul></section>
  {confirm&&<Modal title="Submit this concern?" busy={busy} onClose={()=>setConfirm(false)}><p className="text-sm leading-6">Your concern and selected attachments will be sent for coordinator review. </p><p className="mt-2 text-sm leading-6">Staff will see {form.isAnonymous?<strong>Anonymous student</strong>:<strong>your name</strong>} as the submitter. Submitted concerns cannot be edited through this form.</p><div className="mt-5 flex justify-end gap-3"><button type="button" className={buttonClass} disabled={busy} onClick={()=>setConfirm(false)}>Back</button><button type="button" className={primaryClass} disabled={busy} onClick={submit}>{busy?'Submitting...':'Confirm submission'}</button></div></Modal>}
  {discard&&<Modal title="Discard saved draft?" onClose={()=>setDiscard(null)}><p className="text-sm leading-6">This removes the draft text from this browser. It does not affect submitted concerns.</p><div className="mt-5 flex justify-end gap-3"><button type="button" className={buttonClass} onClick={()=>setDiscard(null)}>Cancel</button><button type="button" className={primaryClass} onClick={removeDraft}>Discard draft</button></div></Modal>}
 </section>
}
