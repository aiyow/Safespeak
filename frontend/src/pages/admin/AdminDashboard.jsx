import { Reports } from './Reports.jsx'
import { SystemSettings } from './SystemSettings.jsx'
import { Profile } from '../shared/Profile.jsx'
import { CategoryManagement } from './CategoryManagement.jsx'
import { UsersAccess } from './UsersAccess.jsx'
import { useState } from 'react'
import { ArrowRight, BarChart3, BookOpen, ChevronRight, Clock3, Database, Inbox, LayoutGrid, ShieldCheck, UsersRound } from 'lucide-react'
import { WorkspaceIntro, WorkspaceMetrics, WorkspaceSidebar, WorkspaceTable, WorkspaceTopbar } from '../../components/WorkspaceChrome.jsx'
import { useAuth } from '../../context/authContext.js'
import { FAQManagement } from './FAQManagement.jsx'
import { AuditLogs, AuditRows, AuditDetail } from './AuditLogs.jsx'
import { useApiList } from '../../hooks/useApiList.js'
import { Feedback, buttonClass, primaryClass } from '../../components/ModuleUI.jsx'
import { Notifications } from '../shared/Notifications.jsx'
import { useSearchParams } from 'react-router-dom'
const modules = [
  { key: 'users', label: 'Users & access', description: 'Accounts, roles, and access scope', icon: UsersRound },
  { key: 'categories', label: 'Category Management', description: 'Concern categories and availability', icon: Inbox },
  { key: 'faq', label: 'FAQ Management', description: 'Help desk answers for students', icon: BookOpen },
  { key: 'reports', label: 'Reports', description: 'Concern statistics and trends', icon: BarChart3 },
  { key: 'system', label: 'System Settings', description: 'Submissions and Help Desk information', icon: Database },
  { key: 'activity', label: 'Audit Logs', description: 'Administrative actions and system events', icon: Clock3 },
]
const sections = [{ key: 'overview', label: 'Overview', icon: LayoutGrid }, ...modules]

const metrics = [
  { label: 'Accounts', value: '', detail: 'Active accounts', icon: UsersRound },
  { label: 'CCS personnel', value: '', detail: 'Personnel accounts', icon: ShieldCheck },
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
  const userMetrics = liveMetrics.map(item => item.label === 'Concern records' ? {...item,value:concernSummary.data.total ?? ''} : item.label === 'Accounts' ? { ...item, value: summary.data.accounts ?? '' } : item.label === 'CCS personnel' ? { ...item, value: summary.data.personnel ?? '' } : item)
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
      <section className="mb-6 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5" aria-labelledby="management-title">
        <h2 id="management-title" className="mb-3 text-base font-semibold">Management tools</h2>
        <div className="motion-stagger grid gap-2 min-[520px]:grid-cols-2 min-[1200px]:grid-cols-3">
          {modules.map(({ key, label, description, icon: Icon }) => (
            <button type="button" key={key} onClick={() => onSelect(key)} className="motion-shortcut grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg border border-line px-3 py-3 text-left hover:bg-canvas">
              <span className="grid size-8 place-items-center rounded-lg bg-subtle text-secondary"><Icon size={16} aria-hidden="true" /></span>
              <span>
                <strong className="block text-sm font-medium">{label}</strong>
                <small className="mt-0.5 block text-xs leading-5 text-muted">{description}</small>
              </span>
              <ChevronRight size={15} className="text-quiet" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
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
