import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Coins, Users, BookOpen, HeartHandshake, ArrowRight } from 'lucide-react'
import { api, ApiError } from '../api'
import { useLang, formatXOF, formatDate, DictKey } from '../i18n'
import { useAuth } from '../auth'
import { Spinner } from '../components/cards'

interface DashData {
  totals: { subscribers: number; revenue: number; posts: number; readers: number }
  publications: {
    id: string
    slug: string
    name: string
    lang: string
    cover_color: string
    subscriber_count: number
    post_count: number
    revenue: number
  }[]
  recent_payments: {
    amount: number
    plan: string
    method: string
    created_at: string
    publication_name: string
    reader_name: string
  }[]
  recent_posts: { id: string; title: string; created_at: string; premium: number }[]
}

export default function Dashboard() {
  const { t, lang } = useLang()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<DashData | null>(null)

  // create-post form
  const [pubSlug, setPubSlug] = useState('')
  const [title, setTitle] = useState('')
  const [excerpt, setExcerpt] = useState('')
  const [content, setContent] = useState('')
  const [premium, setPremium] = useState(false)
  const [formMsg, setFormMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user) return
    api
      .dashboard()
      .then((d: DashData) => {
        setData(d)
        if (d.publications.length > 0 && !pubSlug) setPubSlug(d.publications[0].slug)
      })
      .catch(() => {})
  }, [user])

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-stone-500">
        <p>{t('post.lockedLogin')}</p>
        <button onClick={() => navigate('/login?next=/dashboard')} className="btn-primary mt-4">
          {t('nav.login')}
        </button>
      </div>
    )
  }
  if (!data) return <Spinner label={t('common.loading')} />

  const publish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pubSlug || title.trim().length < 3 || content.trim().length < 10) {
      setFormMsg({ ok: false, text: t('create.required') })
      return
    }
    setBusy(true)
    setFormMsg(null)
    try {
      const post = await api.createPost({
        publication_slug: pubSlug,
        title: title.trim(),
        excerpt: excerpt.trim(),
        content: content.trim(),
        premium,
      })
      setTitle('')
      setExcerpt('')
      setContent('')
      setPremium(false)
      setFormMsg({ ok: true, text: t('dash.published') })
      api.dashboard().then(setData).catch(() => {})
      setTimeout(() => navigate(`/post/${post.id}`), 700)
    } catch (err) {
      setFormMsg({ ok: false, text: err instanceof ApiError ? err.message : t('auth.errorGeneric') })
    } finally {
      setBusy(false)
    }
  }

  const stats = [
    { icon: Coins, label: t('dash.revenue'), value: formatXOF(data.totals.revenue, lang), accent: 'text-sun-600 bg-sun-400/15' },
    { icon: Users, label: t('dash.subscribers'), value: String(data.totals.subscribers), accent: 'text-brand-700 bg-brand-50' },
    { icon: BookOpen, label: t('dash.posts'), value: String(data.totals.posts), accent: 'text-sky-700 bg-sky-50' },
    { icon: HeartHandshake, label: t('dash.readers'), value: String(data.totals.readers), accent: 'text-purple-700 bg-purple-50' },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-serif text-3xl font-bold">{t('dash.title')}</h1>
      <p className="mt-1 text-stone-500">
        {t('dash.welcome')}, <strong>{user.name}</strong> 👋
      </p>

      {/* STATS */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, accent }, i) => (
          <div key={i} className="rounded-2xl border border-stone-200 bg-white p-5">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}>
              <Icon size={20} />
            </span>
            <p className="mt-3 font-serif text-2xl font-black">{value}</p>
            <p className="text-sm text-stone-500">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[380px_1fr]">
        {/* LEFT: publications + payments */}
        <div className="space-y-8">
          <section>
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold">{t('dash.myPubs')}</h2>
              <Link to="/create-publication" className="text-sm font-semibold text-brand-700 hover:underline">
                + {t('nav.create')}
              </Link>
            </div>
            {data.publications.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-stone-300 p-6 text-center">
                <p className="text-sm text-stone-500">{t('dash.noPub')}</p>
                <Link to="/create-publication" className="btn-primary mt-3">
                  {t('dash.createFirst')}
                </Link>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {data.publications.map((p) => (
                  <Link
                    key={p.id}
                    to={`/pub/${p.slug}`}
                    className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-brand-600"
                  >
                    <span className="h-10 w-1.5 rounded-full" style={{ backgroundColor: p.cover_color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{p.name}</p>
                      <p className="text-xs text-stone-500">
                        {p.subscriber_count} {t('pub.subscribers')} · {p.post_count}{' '}
                        {t('pub.posts').toLowerCase()} · {formatXOF(p.revenue, lang)}
                      </p>
                    </div>
                    <ArrowRight size={16} className="shrink-0 text-brand-600" />
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="font-serif text-xl font-bold">{t('dash.payments')}</h2>
            {data.recent_payments.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
                {t('dash.noPayments')}
              </p>
            ) : (
              <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                {data.recent_payments.map((p, i) => (
                  <div key={i} className={`flex items-center justify-between gap-3 p-4 ${i > 0 ? 'border-t border-stone-100' : ''}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {p.reader_name} <span className="font-normal text-stone-400">→</span> {p.publication_name}
                      </p>
                      <p className="text-xs text-stone-500">
                        {t(`sub.method.${p.method}` as DictKey)} · {t(`pub.${p.plan}` as DictKey)} ·{' '}
                        {formatDate(p.created_at, lang)}
                      </p>
                    </div>
                    <span className="shrink-0 font-serif font-bold text-brand-700">
                      +{formatXOF(p.amount, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT: create post */}
        <section>
          <h2 className="font-serif text-xl font-bold">{t('dash.newPost')}</h2>
          {data.publications.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
              {t('dash.noPub')}
            </p>
          ) : (
            <form onSubmit={publish} className="mt-3 space-y-4 rounded-2xl border border-stone-200 bg-white p-6">
              {data.publications.length > 1 && (
                <div>
                  <label className="label">{t('dash.myPubs')}</label>
                  <select className="input" value={pubSlug} onChange={(e) => setPubSlug(e.target.value)}>
                    {data.publications.map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="label">{t('dash.postTitle')}</label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
              </div>
              <div>
                <label className="label">{t('dash.postExcerpt')}</label>
                <input className="input" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} maxLength={220} />
              </div>
              <div>
                <label className="label">{t('dash.postContent')}</label>
                <textarea
                  className="input min-h-[220px] resize-y"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-sun-400/10 px-4 py-3 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={premium}
                  onChange={(e) => setPremium(e.target.checked)}
                  className="h-4 w-4 accent-brand-700"
                />
                {t('dash.premiumLabel')}
              </label>
              {formMsg && (
                <p
                  className={`rounded-lg px-3 py-2 text-sm ${
                    formMsg.ok ? 'bg-brand-50 text-brand-800' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {formMsg.text}
                </p>
              )}
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? t('dash.publishing') : t('dash.publish')}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
