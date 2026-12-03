import { Profile } from '../shared/Profile.jsx'
import { SubmitConcern } from './SubmitConcern.jsx'
import { MyConcerns } from './MyConcerns.jsx'
import { ConcernDetails } from '../shared/ConcernDetails.jsx'
import { ConcernRows } from '../shared/ConcernList.jsx'
import { useApiList } from '../../hooks/useApiList.js'
import { Feedback, buttonClass, primaryClass } from '../../components/ModuleUI.jsx'
import { useSearchParams } from 'react-router-dom'
import { Notifications } from '../shared/Notifications.jsx'
import { HelpDesk } from '../shared/HelpDesk.jsx'
import { useState } from 'react'
import { ArrowRight, Check, CircleHelp, Clock3, Inbox, LayoutGrid, MessageSquareText, Plus } from 'lucide-react'
import { WorkspaceIntro, WorkspaceMetrics, WorkspaceSidebar, WorkspaceSidebarProfile, WorkspaceTable, WorkspaceTopbar } from '../../components/WorkspaceChrome.jsx'
import { useAuth } from '../../context/authContext.js'

const sections = [
  { key: 'overview', label: 'Overview', icon: LayoutGrid },
  { key: 'submit', label: 'Submit a concern', icon: Plus },
  { key: 'concerns', label: 'My concerns', icon: Inbox },
  { key: 'help', label: 'Help desk & FAQ', icon: CircleHelp },
]

const metrics = [
  { label: 'Total concerns', value: '', detail: 'All your submissions', icon: Inbox },
  { label: 'Awaiting review', value: '', detail: 'Awaiting an initial review', icon: Clock3 },
  { label: 'In progress', value: '', detail: 'Being reviewed or addressed', icon: MessageSquareText },
  { label: 'Resolved', value: '', detail: 'Resolved and closed concerns', icon: Check },
]

function StudentOverview({ name, onSelect, onOpen }) {
  const summary = useApiList('/concerns/summary')
  const recent = useApiList('/concerns', { view: 'mine', pageSize: 5 })
  const keys = ['total','awaitingReview','inProgress','resolved']
  const liveMetrics = metrics.map((metric,index) => ({...metric,value:summary.error||summary.loading?'':summary.data[keys[index]]??''}))
  return (
    <>
      <WorkspaceIntro
        title={`Hello, ${name}.`}
        description="Submit a concern or follow the progress of an existing one."
        action={
          <button type="button" onClick={() => onSelect('submit')} className={`${primaryClass} inline-flex items-center gap-2`}>
            <Plus size={17} aria-hidden="true" /> Submit a concern
          </button>
        }
      />
      <Feedback loading={summary.loading || recent.loading} error={summary.error || recent.error} reload={() => {summary.reload();recent.reload()}} />
      <WorkspaceMetrics metrics={liveMetrics} />
      <WorkspaceTable
        id="student-concerns-title"
        title="Your recent concerns"
        columns={['Concern', 'Category', 'Status', 'Submitted', 'Details']}
        action={<button type="button" onClick={() => onSelect('concerns')} className={`${buttonClass} gap-2`}>View all <ArrowRight size={15} aria-hidden="true" /></button>}
      ><ConcernRows rows={recent.loading ? [] : recent.data} onOpen={onOpen} /></WorkspaceTable>

      <section className="mt-6 flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5" aria-labelledby="student-help-title">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-subtle text-secondary"><CircleHelp size={18} aria-hidden="true" /></span>
          <div>
            <h2 id="student-help-title" className="text-sm font-semibold">Help desk &amp; FAQ</h2>
            <p className="mt-1 text-sm leading-6 text-muted">Find answers about submitting and following up on concerns.</p>
          </div>
        </div>
        <button type="button" onClick={() => onSelect('help')} className={`${buttonClass} gap-2`}>Visit the help desk <ArrowRight size={15} aria-hidden="true" /></button>
      </section>
    </>
  )
}

export function StudentDashboard() {
  const { user } = useAuth()
  const [draftDirty, setDraftDirty] = useState(false)
  const [sectionKey, setSelected] = useState('overview')
  const [params, setParams] = useSearchParams()
  const concernId = params.get('concern')
  const selected = concernId ? 'concerns' : params.has('notifications') ? 'notifications' : params.has('profile') ? 'profile' : sectionKey
  const section = sections.find(item => item.key === selected) || { label: selected === 'profile' ? 'Profile' : 'Notifications' }
  const firstName = user.fullName.trim().split(/\s+/)[0]

  function selectSection(key) {
    if (selected === 'submit' && key !== 'submit' && draftDirty && !window.confirm('Leave the form with unsaved edits? Return to Submit a concern to continue, or save a browser draft first.')) return false
    setSelected(key)
    setParams(['notifications','profile'].includes(key) ? {[key]: '1'} : {}, { replace: true })
    window.scrollTo(0, 0)
    return true
  }
  function openConcern(id) { if(selected === 'submit' && draftDirty && !window.confirm('Leave the form with unsaved edits? Save a browser draft first if you want to keep the text.')) return false; setSelected('concerns'); setParams({concern:id}); window.scrollTo(0, 0); return true }
  function navigateNotification(target) { if(target.kind === 'profile')return selectSection('profile'); return target.kind === 'notifications' ? selectSection('notifications') : target.kind === 'concern' ? openConcern(target.id) : false }

  return (
    <div className="grid min-h-svh grid-cols-[232px_minmax(0,1fr)] bg-canvas max-[720px]:grid-cols-1 max-[720px]:grid-rows-[auto_1fr]" data-role="student">
      <WorkspaceSidebar label="Student workspace" sections={sections} selected={selected} onSelect={selectSection}>
        <WorkspaceSidebarProfile name={user.fullName} role="Student" />
      </WorkspaceSidebar>
      <div className="flex min-w-0 flex-col">
        <WorkspaceTopbar label="Student portal" section={section.label} role="Student" name={user.fullName} onNotificationNavigate={navigateNotification} />
        <main className="workspace-main mx-auto w-full max-w-[1400px] flex-1 px-[clamp(16px,3.5vw,40px)] pt-7 pb-10">
          {selected === 'overview' && <StudentOverview name={firstName} onSelect={selectSection} onOpen={openConcern} />}
          <div hidden={selected !== 'submit'}><SubmitConcern onDirtyChange={setDraftDirty} onView={openConcern} active={selected === 'submit'} /></div>
          {selected === 'concerns' && (concernId ? <ConcernDetails key={concernId} id={concernId} backLabel="Back to my concerns" onBack={() => selectSection('concerns')} /> : <MyConcerns onOpen={openConcern} />)}
          {selected === 'notifications' && <Notifications onNavigate={navigateNotification} />}
          {selected === 'profile' && <Profile />}
          {selected === 'help' && <HelpDesk onNavigate={selectSection} />}
        </main>
        <footer className="border-t border-line px-[clamp(18px,4vw,44px)] py-[18px] text-[.67rem] text-muted">SafeSpeak · College of Computing Studies</footer>
      </div>
    </div>
  )
}
