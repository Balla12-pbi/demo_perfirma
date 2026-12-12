'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mark } from '@/components/Mark'
import { createClient } from '@/lib/supabase/client'

function LoginForm () {
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get('next')?.startsWith('/') ? params.get('next')! : '/app'
  const [mode, setMode] = useState<'password' | 'link' | 'signup'>('password')
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('')
  const [msg, setMsg] = useState<{ tone: '' | 'bad', text: string } | null>(params.get('error') ? { tone: 'bad', text: 'That sign-in link has expired. Ask for a new one.' } : null)
  const [busy, setBusy] = useState(false)

  async function submit (e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null)
    const supabase = createClient()
    const redirectTo = `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`
    try {
      if (mode === 'password') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        router.replace(next); router.refresh(); return
      }
      if (mode === 'link') {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo, shouldCreateUser: false } })
        if (error) throw error
        setMsg({ tone: '', text: 'Check your email for a sign-in link.' })
      } else {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo, data: { full_name: name } } })
        if (error) throw error
        setMsg({ tone: '', text: 'Check your email to confirm your address, then sign in.' })
      }
    } catch (err: any) {
      setMsg({ tone: 'bad', text: err?.message ?? 'That did not work.' })
    } finally { setBusy(false) }
  }

  return (
    <main className="auth">
      <form className="card stack" onSubmit={submit}>
        <div className="brand"><Mark /> perfirma</div>
        <h1>{mode === 'signup' ? 'Create your account' : 'Sign in'}</h1>
        {mode === 'signup' && <label className="field">Name<input id="name" value={name} onChange={e => setName(e.target.value)} required autoComplete="name" /></label>}
        <label className="field">Work email<input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></label>
        {mode !== 'link' && <label className="field">Password<input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={10}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>}
        {msg && <div className={'notice ' + msg.tone}>{msg.text}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Working…' : mode === 'password' ? 'Sign in' : mode === 'link' ? 'Email me a link' : 'Create account'}</button>
        <div className="row small">
          {mode !== 'password' && <a href="#" onClick={e => { e.preventDefault(); setMode('password') }}>Sign in with a password</a>}
          {mode !== 'link' && <a href="#" onClick={e => { e.preventDefault(); setMode('link') }}>Email me a sign-in link</a>}
          {mode !== 'signup' && <a href="#" onClick={e => { e.preventDefault(); setMode('signup') }}>Create an account</a>}
        </div>
        <p className="muted small">Invited to a company? Use the email the invitation went to; you join it on your first sign-in.</p>
      </form>
    </main>
  )
}

export default function Login () {
  return <Suspense><LoginForm /></Suspense>
}
