import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { api, ApiError } from '../api'
import { useLang } from '../i18n'
import { useAuth } from '../auth'

export default function CreatePublication() {
  const { t, lang: uiLang } = useLang()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [lang, setLang] = useState<'fr' | 'en'>(uiLang)
  const [tags, setTags] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-stone-500">
        <p>{t('post.lockedLogin')}</p>
        <button onClick={() => navigate('/login?next=/create-publication')} className="btn-primary mt-4">
          {t('nav.login')}
        </button>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 3 || description.trim().length < 10) {
      setError(t('create.required'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const pub = await api.createPublication({
        name: name.trim(),
        description: description.trim(),
        lang,
        tags: tags.split(',').map((s) => s.trim()).filter(Boolean),
      })
      navigate(`/pub/${pub.slug}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('auth.errorGeneric'))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        <BookOpen size={22} />
      </span>
      <h1 className="mt-4 font-serif text-3xl font-bold">{t('create.title')}</h1>
      <p className="mt-1 text-stone-500">{t('create.subtitle')}</p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div>
          <label className="label">{t('create.name')}</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </div>
        <div>
          <label className="label">{t('create.desc')}</label>
          <textarea
            className="input min-h-[110px] resize-y"
            placeholder={t('create.descPlaceholder')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label">{t('create.lang')}</label>
            <div className="flex gap-2">
              {(['fr', 'en'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    lang === l
                      ? 'border-brand-600 bg-brand-50 text-brand-900'
                      : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {l === 'fr' ? 'Français' : 'English'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">{t('create.tags')}</label>
            <input className="input" placeholder="tech, business, santé" value={tags} onChange={(e) => setTags(e.target.value)} />
          </div>
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">
          {busy ? t('common.loading') : t('create.submit')}
        </button>
      </form>
    </div>
  )
}
