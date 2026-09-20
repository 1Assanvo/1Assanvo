import React from 'react'
import { Link } from 'react-router-dom'
import { Lock, MessageCircle, Users, ArrowRight } from 'lucide-react'
import { useLang, formatXOF, formatDate, DictKey } from '../i18n'

export interface Publication {
  id: string
  slug: string
  name: string
  description: string
  lang: string
  tags: string[]
  cover_color: string
  owner?: { id: string; name: string; avatar_color: string; bio?: string }
  subscriber_count: number
  post_count: number
  revenue?: number
  subscription?: { plan: string } | null
}

export interface PostSummary {
  id: string
  title: string
  excerpt: string
  premium: boolean
  lang: string
  created_at: string
  comment_count: number
  accessible: boolean
  content?: string | null
  author?: { id?: string; name: string; avatar_color: string }
  publication?: { id: string; slug: string; name: string; cover_color: string }
}

export function PublicationCard({ pub }: { pub: Publication }) {
  const { lang, t } = useLang()
  return (
    <Link
      to={`/pub/${pub.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-stone-200/60"
    >
      <div className="h-2 w-full" style={{ backgroundColor: pub.cover_color }} />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold leading-snug">{pub.name}</h3>
          <span className="ml-2 shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-stone-500">
            {pub.lang}
          </span>
        </div>
        {pub.owner && (
          <p className="mt-1 text-sm text-stone-500">
            {t('pub.by')} <span className="font-medium text-stone-700">{pub.owner.name}</span>
          </p>
        )}
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-stone-600">{pub.description}</p>
        <div className="mt-4 flex items-center justify-between text-sm text-stone-500">
          <span className="flex items-center gap-1.5">
            <Users size={15} />
            {pub.subscriber_count} {t('pub.subscribers')} · {pub.post_count} {t('pub.posts').toLowerCase()}
          </span>
          <ArrowRight size={16} className="text-brand-600 transition group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  )
}

export function PostCard({ post, showPublication = true }: { post: PostSummary; showPublication?: boolean }) {
  const { lang, t } = useLang()
  return (
    <Link
      to={`/post/${post.id}`}
      className="group flex flex-col rounded-2xl border border-stone-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-stone-200/60"
    >
      <div className="flex items-center gap-2 text-xs">
        {showPublication && post.publication && (
          <span
            className="rounded-full px-2.5 py-1 font-semibold text-white"
            style={{ backgroundColor: post.publication.cover_color }}
          >
            {post.publication.name}
          </span>
        )}
        {post.premium && (
          <span className="flex items-center gap-1 rounded-full bg-sun-400/20 px-2.5 py-1 font-semibold text-sun-600">
            <Lock size={11} /> {t('post.premium')}
          </span>
        )}
        <span className="ml-auto text-stone-400">{formatDate(post.created_at, lang)}</span>
      </div>
      <h3 className="mt-3 font-serif text-lg font-bold leading-snug group-hover:text-brand-800">
        {post.title}
      </h3>
      <p className="mt-2 line-clamp-2 text-sm text-stone-600">{post.excerpt}</p>
      <div className="mt-4 flex items-center gap-2 text-sm text-stone-500">
        {post.author && (
          <>
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: post.author.avatar_color }}
            >
              {post.author.name.charAt(0)}
            </span>
            <span className="font-medium text-stone-700">{post.author.name}</span>
            <span className="text-stone-300">·</span>
          </>
        )}
        <span className="flex items-center gap-1">
          <MessageCircle size={14} /> {post.comment_count}
        </span>
      </div>
    </Link>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-stone-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-brand-600" />
      {label}
    </div>
  )
}

export { formatXOF }
export type { DictKey }
