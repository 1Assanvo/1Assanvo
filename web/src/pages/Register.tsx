import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { useAuth } from '../auth'
import { useLang } from '../i18n'
import { ApiError } from '../api'

export default function Register() {
  const { t, lang } = useLang()
  const { register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await register(email, password, name, lang)
      navigate(params.get('next') || '/')
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? t('auth.error409')
          : err instanceof ApiError && err.status === 422
            ? t('auth.errorGeneric')
            : t('auth.errorGeneric'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-stone-200 bg-white p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-800 text-white">
          <Compass size={22} />
        </span>
        <h1 className="mt-4 font-serif text-2xl font-bold">{t('auth.signupTitle')}</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="label">{t('auth.name')}</label>
            <input className="input" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('auth.email')}</label>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('auth.password')}</label>
            <input className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {t('auth.submitSignup')}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-stone-500">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            {t('nav.login')}
          </Link>
        </p>
      </div>
    </div>
  )
}
