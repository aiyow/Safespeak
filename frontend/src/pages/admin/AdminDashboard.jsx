import { Reports } from './Reports.jsx'
import { SystemSettings } from './SystemSettings.jsx'
import { Profile } from '../shared/Profile.jsx'
import { CategoryManagement } from './CategoryManagement.jsx'
import { UsersAccess } from './UsersAccess.jsx'
import { useState } from 'react'
import { ArrowRight, BarChart3, BookOpen, Clock3, Database, Inbox, LayoutGrid, ShieldCheck, UsersRound } from 'lucide-react'
import { WorkspaceIntro, WorkspaceMetrics, WorkspaceSidebar, WorkspaceTable, WorkspaceTopbar } from '../../components/WorkspaceChrome.jsx'
import { useAuth } from '../../context/authContext.js'
import { FAQManagement } from './FAQManagement.jsx'
import { AuditLogs, AuditRows, AuditDetail } from './AuditLogs.jsx'
import { useApiList } from '../../hooks/useApiList.js'
import { Feedback, buttonClass, primaryClass } from '../../components/ModuleUI.jsx'
import { Notifications } from '../shared/Notifications.jsx'
import { useSearchParams } from 'react-router-dom'
const sections = [
  { key: 'overview', label: 'Overview', icon: LayoutGrid },
  { key: 'users', label: 'Users & access', icon: UsersRound },
  { key: 'categories', label: 'Category Management', icon: Inbox },
  { key: 'faq', label: 'FAQ Management', icon: BookOpen },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
  { key: 'system', label: 'System Settings', icon: Database },
  { key: 'activity', label: 'Audit Logs', icon: Clock3 },
]

const metrics = [
  { label: 'Accounts', value: '', detail: 'Active accounts', icon: UsersRound },
  { label: 'Personnel', value: '', detail: 'Personnel accounts', icon: ShieldCheck },
  { label: 'Concern records', value: '', detail: 'Aggregate count', icon: Inbox },
  { label: 'Published FAQs', value: '', detail: 'Visible in the student help desk', icon: BookOpen },
]

function AdminOverview({ onSelect }) {
  const faqs = useApiList('/admin/faqs', { publication: 'published', pageSize: 1 })
  const summary = useApiList('/admin/users/summary')
  const concernSummary = useApiList('/admin/reports/summary')
  const logs = useApiList('/admin/audit-logs', { pageSize: 5 })
  const [selectedLog, setSelectedLog] = useState(null)
  const liveMetrics = metrics.map(item => item.label === 'Published FAQs' ? { ...item, value: !faqs.loading && !faqs.error ? faqs.pagination.total : '' } : item)
  const userMetrics = liveMetrics.map(item => item.label === 'Concern records' ? {...item,value:concernSummary.data.total ?? ''} : item.label === 'Accounts' ? { ...item, value: summary.data.accounts ?? '' } : item.label === 'Personnel' ? { ...item, value: summary.data.personnel ?? '' } : item)
  return (
    <>
      <WorkspaceIntro
        title="Administration overview"
        description="Manage accounts and settings, and review recent activity."
        action={
          <button type="button" onClick={() => onSelect('users')} className={`${primaryClass} inline-flex items-center gap-2`}>
            Manage users <ArrowRight size={17} aria-hidden="true" />
          </button>
        }
      />
      <Feedback loading={faqs.loading || logs.loading || concernSummary.loading} error={faqs.error || logs.error || summary.error || concernSummary.error} reload={() => { faqs.reload(); logs.reload(); summary.reload(); concernSummary.reload() }} /><WorkspaceMetrics metrics={userMetrics} />
      <WorkspaceTable
        id="admin-activity-title"
        title="Recent activity"
        columns={['Event', 'Actor', 'Record / Setting', 'When']}
        action={<button type="button" onClick={() => onSelect('activity')} className={`${buttonClass} gap-2`}>View audit logs <ArrowRight size={15} aria-hidden="true" /></button>}
      ><AuditRows rows={logs.loading ? [] : logs.data} onOpen={setSelectedLog} /></WorkspaceTable>
      {selectedLog && <AuditDetail log={selectedLog} onClose={() => setSelectedLog(null)} />}
    </>
  )
}

export function AdminDashboard() {
  const { user } = useAuth()
  const [sectionKey, setSection] = useState('overview')
  const [params,setParams] = useSearchParams()
  const selected = params.has('notifications') ? 'notifications' : params.has('profile') ? 'profile' : sectionKey
  function setSelected(key) { setSection(key); setParams(['notifications','profile'].includes(key) ? {[key]:'1'} : {}, {replace:true}); window.scrollTo(0,0); return true }
  function navigateNotification(target) { if(target.kind === 'profile')return setSelected('profile'); if(target.kind === 'settings')return setSelected('system'); return target.kind === 'notifications' ? setSelected('notifications') : false }
  const section = sections.find(item => item.key === selected) || {label:selected === 'profile' ? 'Profile' : 'Notifications'}

  return (
    <div className="grid min-h-svh grid-cols-[232px_minmax(0,1fr)] bg-canvas max-[720px]:grid-cols-1 max-[720px]:grid-rows-[auto_1fr]" data-role="admin">
      <WorkspaceSidebar label="Administration" sections={sections} selected={selected} onSelect={setSelected} />
      <div className="min-w-0">
        <WorkspaceTopbar label="Administration" section={section.label} role="Administrator" name={user.fullName} onNotificationNavigate={navigateNotification} />
        <main className="workspace-main mx-auto w-full max-w-[1400px] px-[clamp(16px,3.5vw,40px)] pt-7 pb-10">
          {selected === 'overview' && <AdminOverview onSelect={setSelected} />}
          <div hidden={selected !== 'faq'}><FAQManagement /></div>
          {selected === 'categories' && <CategoryManagement />}
          {selected === 'users' && <UsersAccess />}
          {selected === 'activity' && <AuditLogs />}
          {selected === 'reports' && <Reports />}
          {selected === 'system' && <SystemSettings />}
          {selected === 'notifications' && <Notifications onNavigate={navigateNotification} />}
          {selected === 'profile' && <Profile />}
        </main>
      </div>
    </div>
  )
}
