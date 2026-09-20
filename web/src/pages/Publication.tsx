import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Users, CheckCircle2, PenLine } from 'lucide-react'
import { api } from '../api'
import { useLang, formatXOF, DictKey } from '../i18n'
import { useAuth } from '../auth'
import { PostCard, PostSummary, Spinner } from '../components/cards'
import SubscribeModal from '../components/SubscribeModal'

interface PubDetail {
  id: string
  slug: string
  name: string
  description: string
  lang: string
  tags: string[]
  cover_color: string
  owner: { id: string; name: string; avatar_color: string; bio?: string }
  subscriber_count: number
  post_count: number
  revenue: number
  subscription: { plan: string } | null
  posts: PostSummary[]
}

export default function Publication() {
  const { slug } = useParams<{ slug: string }>()
  const { t, lang } = useLang()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [pub, setPub] = useState<PubDetail | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [modalPlan, setModalPlan] = useState<'free' | 'monthly' | 'yearly' | null>(null)

  const load = () => {
    if (!slug) return
    api
      .publication(slug)
      .then(setPub)
      .catch(() => setNotFound(true))
  }

  useEffect(load, [slug])

  if (notFound) return <div className="py-24 text-center text-stone-500">404</div>
  if (!pub) return <Spinner label={t('common.loading')} />

  const isOwner = user && pub.owner && user.id === pub.owner.id
  const currentPlan = pub.subscription?.plan

  const plans: { id: 'free' | 'monthly' | 'yearly'; price: number; suffix: string }[] = [
    { id: 'free', price: 0, suffix: '' },
    { id: 'monthly', price: 2000, suffix: t('pub.perMonth') },
    { id: 'yearly', price: 20000, suffix: t('pub.perYear') },
  ]

  const choosePlan = (plan: 'free' | 'monthly' | 'yearly') => {
    if (!user) {
      navigate(`/login?next=/pub/${pub.slug}`)
      return
    }
    setModalPlan(plan)
  }

  return (
    <div>
      {/* HERO */}
      <section className="text-white" style={{ backgroundColor: pub.cover_color }}>
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-white/70">
            <span className="rounded-full bg-white/15 px-2.5 py-1">{pub.lang}</span>
            {pub.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-white/15 px-2.5 py-1">
                #{tag}
              </span>
            ))}
          </div>
          <h1 className="mt-4 font-serif text-4xl font-black">{pub.name}</h1>
          <p className="mt-3 max-w-2xl text-white/85">{pub.description}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4 text-sm">
            {pub.owner && (
              <span className="flex items-center gap-2 rounded-full bg-white/15 py-1.5 pl-1.5 pr-4">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold"
                  style={{ backgroundColor: pub.owner.avatar_color }}
                >
                  {pub.owner.name.charAt(0)}
                </span>
                {t('pub.by')} <strong>{pub.owner.name}</strong>
              </span>
            )}
            <span className="flex items-center gap-1.5 text-white/85">
              <Users size={16} /> {pub.subscriber_count} {t('pub.subscribers')}
            </span>
            <span className="text-white/85">
              {pub.post_count} {t('pub.posts').toLowerCase()}
            </span>
          </div>
          {isOwner && (
            <Link to="/dashboard" className="btn-secondary mt-6 !border-white/30 !bg-white/10 !text-white hover:!bg-white/20">
              <PenLine size={15} /> {t('pub.manage')}
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[1fr_340px]">
        {/* POSTS */}
        <section>
          <h2 className="font-serif text-xl font-bold">{t('pub.posts')}</h2>
          {pub.posts.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
              {t('explore.noPosts')}
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {pub.posts.map((p) => (
                <PostCard key={p.id} post={p} showPublication={false} />
              ))}
            </div>
          )}
        </section>

        {/* SIDEBAR */}
        <aside className="space-y-6">
          {pub.owner?.bio && (
            <div className="rounded-2xl border border-stone-200 bg-white p-5">
              <h3 className="font-serif font-bold">{t('pub.about')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{pub.owner.bio}</p>
            </div>
          )}

          {!isOwner && (
            <div className="rounded-2xl border border-stone-200 bg-white p-5">
              <h3 className="font-serif font-bold">{t('pub.support')}</h3>
              <p className="mt-1 text-sm text-stone-500">{t('pub.supportDesc')}</p>
              <div className="mt-4 space-y-2.5">
                {plans.map((plan) => {
                  const active = currentPlan === plan.id
                  return (
                    <button
                      key={plan.id}
                      onClick={() => choosePlan(plan.id)}
                      disabled={!!currentPlan}
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${
                        active
                          ? 'border-brand-600 bg-brand-50'
                          : currentPlan
                            ? 'border-stone-200 bg-stone-50 opacity-60'
                            : 'border-stone-200 hover:border-brand-600 hover:bg-brand-50'
                      }`}
                    >
                      <span className="font-semibold">
                        {t(`pub.${plan.id}` as DictKey)}
                        {active && <CheckCircle2 size={14} className="ml-2 inline text-brand-600" />}
                      </span>
                      <span className="text-stone-600">
                        {plan.price === 0 ? t('common.free') : formatXOF(plan.price, lang)}{' '}
                        {plan.suffix && <span className="text-xs text-stone-400">{plan.suffix}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
              {currentPlan ? (
                <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-brand-700">
                  <CheckCircle2 size={15} /> {t('pub.subscribed')}
                </p>
              ) : null}
            </div>
          )}
        </aside>
      </div>

      {modalPlan && (
        <SubscribeModal
          publication={{ slug: pub.slug, name: pub.name }}
          plan={modalPlan}
          onClose={() => setModalPlan(null)}
          onSubscribed={load}
        />
      )}
    </div>
  )
}
