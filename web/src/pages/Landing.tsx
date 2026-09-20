import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Users, Coins, Sparkles } from 'lucide-react'
import { api } from '../api'
import { useLang } from '../i18n'
import { PublicationCard, Publication } from '../components/cards'

interface Stats {
  publications: number
  posts: number
  creators: number
  readers: number
}

export default function Landing() {
  const { t } = useLang()
  const [stats, setStats] = useState<Stats | null>(null)
  const [pubs, setPubs] = useState<Publication[]>([])

  useEffect(() => {
    api.stats().then(setStats).catch(() => {})
    api.publications().then((data: Publication[]) => setPubs(data.slice(0, 3))).catch(() => {})
  }, [])

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden bg-brand-950 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(60rem 30rem at 80% -10%, rgba(22,163,74,0.45), transparent 60%), radial-gradient(40rem 24rem at 10% 110%, rgba(217,119,6,0.3), transparent 60%)',
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-brand-100">
            <Sparkles size={14} className="text-sun-400" /> {t('landing.badge')}
          </span>
          <h1 className="mt-6 max-w-3xl font-serif text-4xl font-black leading-tight sm:text-6xl">
            {t('landing.title1')} <span className="text-sun-400">{t('landing.title2')}</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-brand-100/80">
            {t('landing.subtitle')}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/explore" className="btn-primary !bg-white !px-6 !py-3 !text-brand-900 hover:!bg-brand-50">
              {t('landing.ctaExplore')} <ArrowRight size={16} />
            </Link>
            <Link
              to="/create-publication"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              {t('landing.ctaCreate')}
            </Link>
          </div>

          {stats && (
            <dl className="mt-14 grid grid-cols-2 gap-6 border-t border-white/10 pt-8 sm:grid-cols-4">
              {[
                [stats.publications, t('landing.statPublications')],
                [stats.posts, t('landing.statPosts')],
                [stats.creators, t('landing.statCreators')],
                [stats.readers, t('landing.statReaders')],
              ].map(([n, label], i) => (
                <div key={i}>
                  <dt className="font-serif text-3xl font-black text-sun-400">{n as number}</dt>
                  <dd className="mt-1 text-sm text-brand-100/70">{label as string}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="font-serif text-3xl font-bold">{t('landing.howTitle')}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            { icon: BookOpen, title: t('landing.how1Title'), desc: t('landing.how1Desc') },
            { icon: Users, title: t('landing.how2Title'), desc: t('landing.how2Desc') },
            { icon: Coins, title: t('landing.how3Title'), desc: t('landing.how3Desc') },
          ].map(({ icon: Icon, title, desc }, i) => (
            <div key={i} className="rounded-2xl border border-stone-200 bg-white p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Icon size={22} />
              </span>
              <h3 className="mt-4 font-serif text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURED */}
      {pubs.length > 0 && (
        <section className="bg-stone-100/60 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="flex items-end justify-between">
              <h2 className="font-serif text-3xl font-bold">{t('landing.featured')}</h2>
              <Link to="/explore" className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                {t('nav.explore')} <ArrowRight size={15} />
              </Link>
            </div>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {pubs.map((p) => (
                <PublicationCard key={p.id} pub={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CREATOR CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-sun-500 to-sun-600 px-8 py-12 text-center text-white">
          <h2 className="font-serif text-3xl font-black">{t('landing.creatorBand')}</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/90">{t('landing.creatorBandSub')}</p>
          <Link
            to="/register"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-sun-600 transition hover:bg-sun-400/10 hover:text-white"
          >
            {t('landing.ctaCreate')} <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  )
}
