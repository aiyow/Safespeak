import { Profile } from '../shared/Profile.jsx'
import { useApiList } from '../../hooks/useApiList.js'
import { Feedback, buttonClass, primaryClass } from '../../components/ModuleUI.jsx'
import { HelpDesk } from '../shared/HelpDesk.jsx'
import { ConcernDetails } from '../shared/ConcernDetails.jsx'
import { ConcernRows } from '../shared/ConcernList.jsx'
import { ConcernQueue } from './ConcernQueue.jsx'
import { MyAssignments } from './MyAssignments.jsx'
import { Referrals } from './Referrals.jsx'
import { Notifications } from '../shared/Notifications.jsx'
import { useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import { ArrowRight, Check, CircleHelp, Clock3, Inbox, LayoutGrid, Send, UsersRound } from 'lucide-react'
import { WorkspaceIntro, WorkspaceMetrics, WorkspaceSidebar, WorkspaceSidebarProfile, WorkspaceTable, WorkspaceTopbar } from '../../components/WorkspaceChrome.jsx'
import { useAuth } from '../../context/authContext.js'
const sections = [
  { key: 'overview', label: 'Overview', icon: LayoutGrid },
  { key: 'queue', label: 'Concern queue', icon: Inbox },
  { key: 'assignments', label: 'My assignments', icon: UsersRound },
  { key: 'referrals', label: 'Referrals', icon: Send },
  { key: 'help', label: 'Help desk & FAQ', icon: CircleHelp },
]

const metrics = [
  { label: 'Within your scope', value: '', detail: 'Concerns you can review', icon: Inbox },
  { label: 'Awaiting review', value: '', detail: 'Ready for an initial review', icon: Clock3 },
  { label: 'Assigned to you', value: '', detail: 'Active assignments', icon: UsersRound },
  { label: 'Resolved', value: '', detail: 'Recorded outcomes', icon: Check },
]

function PersonnelOverview({ name, onSelect, onOpen, coordinator, hasAssignments }) {
  const access = useApiList('/access/me')
  const summary = useApiList('/concerns/summary')
  const recent = useApiList('/concerns', { view: coordinator ? 'queue' : 'assigned', pageSize: 5 })
  const keys = ['total','awaitingReview','assignedToYou','resolved']
  const liveMetrics = metrics.flatMap((metric,index) => {
    if(index===2&&coordinator&&!hasAssignments)return []
    return [{...metric,label:index===0?(coordinator?'Concern queue':'Your assigned cases'):metric.label,value:summary.loading||summary.error?'':summary.data[keys[index]]??''}]
  })
  return (
    <>
      <WorkspaceIntro
        title={`Hello, ${name}.`}
        description={coordinator ? 'Review new concerns and coordinate assignments.' : 'Review your assignments and record case updates.'}
        action={
          <button type="button" onClick={() => onSelect(coordinator ? 'queue' : 'assignments')} className={`${primaryClass} inline-flex items-center gap-2`}>
            {coordinator ? 'Open concern queue' : 'View my assignments'} <ArrowRight size={17} aria-hidden="true" />
          </button>
        }
      />
      <Feedback loading={summary.loading || recent.loading} error={summary.error || recent.error} reload={() => {summary.reload();recent.reload()}} />
      <WorkspaceMetrics metrics={liveMetrics} />
      <div className="grid grid-cols-[minmax(0,2.75fr)_minmax(220px,1fr)] items-start gap-[22px] max-[1100px]:grid-cols-1">
        <WorkspaceTable
          id="personnel-queue-title"
          title={coordinator ? 'Concern queue' : 'My assignments'}
          description={coordinator ? 'Recent submissions for coordinator intake.' : 'Recent cases assigned to you.'}
          columns={['Concern / Student', 'Category', 'Status', 'Assigned to', 'Submitted', 'Details']}
          action={<button type="button" onClick={() => onSelect(coordinator ? 'queue' : 'assignments')} className={`${buttonClass} gap-2`}>View all <ArrowRight size={15} aria-hidden="true" /></button>}
        ><ConcernRows rows={recent.loading ? [] : recent.data} staff onOpen={onOpen} /></WorkspaceTable>
        <section className="min-h-40 min-w-0 rounded-xl border border-line bg-surface px-[clamp(17px,2vw,24px)] py-[21px] shadow-card" aria-labelledby="personnel-scope-title">
          <h2 id="personnel-scope-title" className="mb-2.5 text-[1.01rem] font-semibold leading-[1.35]">Assignment eligibility</h2>
          <Feedback loading={access.loading} error={access.error} reload={access.reload} /><ul className="flex flex-wrap gap-2">{access.data?.categories?.map(category => <li key={category.id} className="rounded-md border border-line bg-subtle px-2 py-1 text-xs text-secondary">{category.name}</li>)}</ul>
        </section>
      </div>
    </>
  )
}

export function PersonnelDashboard() {
  const { user } = useAuth()
  const [sectionKey, setSelected] = useState('overview')
  const [params, setParams] = useSearchParams()
  const assignments = useApiList('/concerns', { view: 'assigned', pageSize: 1 })
  const concernId = params.get('concern'), referralId = params.get('referral')
  const selected = concernId ? (params.get('from') === 'assignments' ? 'assignments' : user.isIntakeCoordinator ? 'queue' : 'assignments') : referralId ? 'referrals' : params.has('notifications') ? 'notifications' : params.has('profile') ? 'profile' : sectionKey
  // Keep existing personal cases reachable for coordinators who also handle concerns.
  const hasAssignments = assignments.pagination.total > 0
  const visibleSections = sections.filter(item => {
    if(item.key==='queue')return user.isIntakeCoordinator
    if(item.key==='assignments')return !user.isIntakeCoordinator||hasAssignments||selected==='assignments'
    return true
  })
  const section = sections.find(item => item.key === selected) || { label: selected === 'profile' ? 'Profile' : 'Notifications' }
  const firstName = user.fullName.trim().split(/\s+/)[0]

  function selectSection(key) {
    setSelected(key)
    if(user.isIntakeCoordinator)assignments.reload()
    setParams(['notifications','profile'].includes(key) ? {[key]: '1'} : {}, { replace: true })
    window.scrollTo(0, 0)
    return true
  }
  // Open assignment details in the list that launched them, including for coordinators.
  function openConcern(id, fromAssignments = false) {
    setSelected(fromAssignments || !user.isIntakeCoordinator ? 'assignments' : 'queue')
    setParams({ concern: id, ...(fromAssignments ? { from: 'assignments' } : {}) })
    window.scrollTo(0, 0)
    return true
  }
  function openReferral(id) { setSelected('referrals'); setParams({referral:id}); window.scrollTo(0,0); return true }
  function navigateNotification(target) { if(target.kind === 'profile')return selectSection('profile'); return target.kind === 'notifications' ? selectSection('notifications') : target.kind === 'referral' ? openReferral(target.id) : target.kind === 'concern' ? openConcern(target.id) : false }

  return (
    <div className="grid min-h-svh grid-cols-[232px_minmax(0,1fr)] bg-canvas max-[720px]:grid-cols-1 max-[720px]:grid-rows-[auto_1fr] [&>div]:flex [&>div]:flex-col [&_main]:flex-1" data-role="personnel">
      <WorkspaceSidebar label="Personnel workspace" sections={visibleSections} selected={selected} onSelect={selectSection}>
        <WorkspaceSidebarProfile name={user.fullName} role={user.isIntakeCoordinator ? 'Coordinator' : 'Personnel'} />
      </WorkspaceSidebar>
      <div className="min-w-0">
        <WorkspaceTopbar label="Personnel workspace" section={section.label} role={user.isIntakeCoordinator ? "Coordinator" : "Personnel"} name={user.fullName} onNotificationNavigate={navigateNotification} />
        <main className="workspace-main mx-auto w-full max-w-[1400px] px-[clamp(16px,3.5vw,40px)] pt-7 pb-10">
          {selected === 'overview' && <PersonnelOverview name={firstName} onSelect={selectSection} onOpen={openConcern} coordinator={user.isIntakeCoordinator} hasAssignments={hasAssignments} />}
          {['queue','assignments'].includes(selected) && (concernId ? <ConcernDetails key={concernId} id={concernId} backLabel={selected === 'queue' ? 'Back to concern queue' : 'Back to my assignments'} onBack={() => selectSection(selected)} onOpenReferral={openReferral} onChanged={user.isIntakeCoordinator ? assignments.reload : undefined} /> : selected === 'queue' && user.isIntakeCoordinator ? <ConcernQueue onOpen={openConcern} /> : <MyAssignments onOpen={id => openConcern(id, true)} />)}
          {selected === 'referrals' && <Referrals id={referralId} onOpen={openReferral} onBack={() => selectSection('referrals')} onOpenConcern={openConcern} />}
          {selected === 'notifications' && <Notifications onNavigate={navigateNotification} />}
          {selected === 'profile' && <Profile />}
          {selected === 'help' && <HelpDesk onNavigate={selectSection} />}
        </main>
        <footer className="flex flex-wrap justify-between gap-2 border-t border-line px-[clamp(18px,4vw,44px)] py-[18px] text-[.67rem] text-muted"><span>SafeSpeak · College of Computing Studies</span></footer>
      </div>
    </div>
  )
}
