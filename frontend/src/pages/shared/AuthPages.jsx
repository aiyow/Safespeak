import { useState } from 'react'
import { ArrowRight, Check, Lock } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AuthPageContent } from '../../components/AuthLayout.jsx'
import { PasswordField } from '../../components/PasswordField.jsx'
import { RegistrationNameFields, StudentRegistrationFields } from '../../components/RegistrationFields.jsx'
import { Feedback } from '../../components/ModuleUI.jsx'
import { paths, roles } from '../../constants/routes.js'
import { useAuth } from '../../context/authContext.js'
import { useRegistration } from '../../hooks/useRegistration.js'
import { auth } from '../../services/auth.js'

function EmailField() {
  return (
    <div className="account-field">
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" maxLength={255} required />
    </div>
  )
}

function SubmitButton({ children, pending }) {
  return (
    <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white enabled:hover:bg-brand-hover disabled:opacity-60" type="submit" disabled={pending}>
      {children} <ArrowRight size={17} aria-hidden="true" />
    </button>
  )
}

export function LoginPage() {
  const { login } = useAuth()
  const location = useLocation()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      await login(Object.fromEntries(new FormData(event.currentTarget)))
    } catch (error) {
      setError(error.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthPageContent title="Sign in" description="Use your SafeSpeak account to access your workspace.">
      <form className="grid gap-5" onSubmit={submit}>
        {location.state?.registered && <p className="motion-notice flex gap-2 rounded-lg border border-positive-line bg-positive-soft p-3 text-sm text-positive" role="status"><Check size={18} className="shrink-0" aria-hidden="true" /> Account created. Sign in to continue.</p>}
        <EmailField />
        <PasswordField />
        <Feedback error={error} />
        <SubmitButton pending={pending}>{pending ? 'Signing in…' : 'Sign in'}</SubmitButton>
      </form>
    </AuthPageContent>
  )
}

export function RegisterPage() {
  const { allowedRoles, loading, error: availabilityError } = useRegistration()
  const navigate = useNavigate()
  const [role, setRole] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      await auth.register(new FormData(event.currentTarget))
      navigate(paths.login, { replace: true, state: { registered: true } })
    } catch (error) {
      setError(error.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthPageContent registration title="Create an account" description={allowedRoles.length ? 'Use fictional details for local testing.' : undefined}>
      {loading && <p className="flex items-center gap-2 rounded-lg border border-line bg-canvas p-4 text-sm text-muted" role="status"><span className="motion-loader" aria-hidden="true"/>Checking registration availability…</p>}
      <Feedback error={availabilityError} />
      {!loading && !availabilityError && !allowedRoles.length && (
        <div className="flex items-start gap-3 rounded-lg border border-line bg-canvas p-4">
          <Lock size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Registration is closed.</p>
            <p className="mt-1 text-sm leading-6 text-muted">If you already have a SafeSpeak account, choose Sign in.</p>
          </div>
        </div>
      )}
      {allowedRoles.length > 0 && (
        <form className="grid gap-5" onSubmit={submit}>
          <fieldset className="min-w-0">
            <legend className="mb-2.5 text-sm font-semibold">Account role</legend>
            <div className="grid gap-2 min-[480px]:grid-cols-3">
              {allowedRoles.map(allowedRole => {
                const { icon: Icon, label } = roles[allowedRole]
                return (
                  <label className="relative min-w-0 cursor-pointer" key={allowedRole}>
                    <input className="peer sr-only" type="radio" name="role" value={allowedRole} checked={role === allowedRole}
                      onChange={() => setRole(allowedRole)} required />
                    <span className="flex min-h-12 items-center gap-2 rounded-lg border border-field px-3 py-2.5 text-sm font-medium text-secondary hover:bg-canvas peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand min-[480px]:px-2.5">
                      <Icon size={18} className="shrink-0" aria-hidden="true" />{label}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-2.5 text-sm font-semibold">Personal details</legend>
            <RegistrationNameFields />
          </fieldset>
          {role === 'student' && <StudentRegistrationFields />}
          <fieldset className="grid min-w-0 gap-3.5">
            <legend className="mb-2.5 text-sm font-semibold">Sign-in credentials</legend>
            <EmailField />
            <PasswordField isNew />
          </fieldset>
          <Feedback error={error} />
          <SubmitButton pending={pending}>{pending ? 'Creating account…' : 'Create account'}</SubmitButton>
        </form>
      )}
    </AuthPageContent>
  )
}
