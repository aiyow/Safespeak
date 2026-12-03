import { MessageCircle, MessageCircleCheck } from 'lucide-react'
import { NavLink, Outlet, useMatch } from 'react-router-dom'
import { paths } from '../constants/routes.js'
import { Brand } from './Brand.jsx'

const tabClass = 'relative inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-md px-3 text-sm font-medium text-muted hover:text-ink aria-[current=page]:text-brand-hover'

export function AuthLayout() {
  const isRegistration = Boolean(useMatch(paths.register))

  return (
    <main className="auth-stage isolate min-h-svh px-4 min-[480px]:px-8" data-registration={isRegistration}>
      <div className="auth-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true" />
      <div className="auth-card motion-auth relative mx-auto grid w-full max-w-[38rem] overflow-hidden rounded-2xl border border-white/80 bg-surface shadow-[0_18px_56px_-18px_#2533533d,0_0_0_1px_#26355214] min-[900px]:max-w-[1120px] min-[900px]:grid-cols-[minmax(300px,0.84fr)_minmax(0,1.16fr)]">
        <header className="relative isolate flex flex-col overflow-hidden bg-sidebar p-5 text-white min-[480px]:px-8 min-[900px]:p-10 min-[1100px]:p-12">
          <Brand inverted />
          <div className="motion-auth-copy relative z-10 mt-[clamp(1.5rem,6svh,4rem)] hidden max-w-[19rem] min-[900px]:block">
            <span className="mb-5 block h-1 w-9 rounded-full bg-brand" aria-hidden="true" />
            <p className="text-[clamp(2.4rem,3.8vw,3.8rem)] leading-[1.04] font-semibold tracking-[-0.05em]">CCS concern portal</p>
            <p className="mt-5 max-w-[16rem] text-sm leading-6 text-sidebar-muted">Submit concerns, follow updates, and coordinate responses in one place.</p>
          </div>
          <div className="identity-grid pointer-events-none absolute inset-x-0 bottom-0 hidden h-1/2 min-[900px]:block" aria-hidden="true" />
          <div className="auth-illustration motion-auth-art pointer-events-none absolute right-9 bottom-[clamp(1rem,4svh,2.5rem)] hidden h-36 w-48 min-[900px]:block" aria-hidden="true">
            <MessageCircle className="absolute top-6 left-0 size-[110px] -scale-x-100 text-brand-light/35" strokeWidth={0.8} />
            <MessageCircleCheck className="absolute top-0 right-0 size-[126px] fill-sidebar text-sidebar-muted/70" strokeWidth={0.9} />
          </div>
        </header>

        <section className="auth-pane min-h-0 min-w-0" aria-labelledby="auth-title">
          <nav aria-label="Account access" className="auth-switcher relative mx-auto mt-6 mb-5 grid w-56 max-w-[calc(100%-2rem)] grid-cols-2 gap-1 rounded-xl border border-line bg-subtle p-1 min-[900px]:mt-9 min-[900px]:mb-7">
            <NavLink className={tabClass} to={paths.login}>Sign in</NavLink>
            <NavLink className={tabClass} to={paths.register}>Register</NavLink>
          </nav>
          <div key={isRegistration ? paths.register : paths.login} className="auth-form-scroll min-h-0 px-5 pt-1 pb-7 min-[480px]:px-8 min-[900px]:px-12 min-[900px]:pb-10">
            <Outlet />
          </div>
        </section>
      </div>
    </main>
  )
}

export function AuthPageContent({ title, description, registration = false, children }) {
  return (
    <div className={`motion-auth-content mx-auto w-full ${registration ? 'max-w-[31rem]' : 'max-w-[23rem]'}`}>
      <h1 id="auth-title" className="text-center text-3xl leading-tight font-semibold tracking-[-0.04em] min-[900px]:text-4xl">{title}</h1>
      {description && <p className="mt-2 text-center text-sm leading-6 text-muted">{description}</p>}
      <div className="mt-6">{children}</div>
    </div>
  )
}
