import React, { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { api } from '../api'
import { useLang } from '../i18n'
import { PublicationCard, PostCard, Publication, PostSummary, Spinner } from '../components/cards'

export default function Explore() {
  const { t } = useLang()
  const [q, setQ] = useState('')
  const [langFilter, setLangFilter] = useState<'all' | 'fr' | 'en'>('all')
  const [pubs, setPubs] = useState<Publication[]>([])
  const [posts, setPosts] = useState<PostSummary[] | null>(null)

  useEffect(() => {
    const params: any = {}
    if (q) params.q = q
    api.publications(params).then(setPubs).catch(() => setPubs([]))
  }, [q])

  useEffect(() => {
    const params: any = {}
    if (langFilter !== 'all') params.lang = langFilter
    api.posts(params).then(setPosts).catch(() => setPosts([]))
  }, [langFilter])

  const filteredPubs = useMemo(
    () => pubs.filter((p) => langFilter === 'all' || p.lang === langFilter),
    [pubs, langFilter],
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-serif text-3xl font-bold">{t('explore.title')}</h1>
      <p className="mt-1 text-stone-500">{t('explore.subtitle')}</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            className="input !pl-10"
            placeholder={t('explore.search')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {(['all', 'fr', 'en'] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLangFilter(l)}
              className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                langFilter === l
                  ? 'bg-brand-700 text-white'
                  : 'border border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
              }`}
            >
              {l === 'all' ? t('explore.all') : l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Publications */}
      <section className="mt-10">
        <h2 className="font-serif text-xl font-bold">{t('explore.publications')}</h2>
        {filteredPubs.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            {t('explore.noResults')}
          </p>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPubs.map((p) => (
              <PublicationCard key={p.id} pub={p} />
            ))}
          </div>
        )}
      </section>

      {/* Latest posts */}
      <section className="mt-12">
        <h2 className="font-serif text-xl font-bold">{t('explore.latest')}</h2>
        {posts === null ? (
          <Spinner label={t('common.loading')} />
        ) : posts.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            {t('explore.noPosts')}
          </p>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
