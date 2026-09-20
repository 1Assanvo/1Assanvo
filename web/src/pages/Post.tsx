import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Lock, MessageCircle, ArrowLeft, Trash2, Send } from 'lucide-react'
import { api, ApiError } from '../api'
import { useLang, formatDate } from '../i18n'
import { useAuth } from '../auth'
import { Spinner, PostSummary } from '../components/cards'

interface Comment {
  id: string
  body: string
  name: string
  avatar_color: string
  created_at: string
}

export default function Post() {
  const { id } = useParams<{ id: string }>()
  const { t, lang } = useLang()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [post, setPost] = useState<PostSummary | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    if (!id) return
    api.post(id).then(setPost).catch(() => setError('404'))
    api.comments(id).then(setComments).catch(() => {})
  }

  useEffect(load, [id])

  const sendComment = async () => {
    if (!id || !newComment.trim()) return
    setSending(true)
    try {
      await api.addComment(id, newComment.trim())
      setNewComment('')
      const fresh = await api.comments(id)
      setComments(fresh)
    } catch (e) {
      /* ignore */
    } finally {
      setSending(false)
    }
  }

  const removePost = async () => {
    if (!id) return
    try {
      await api.deletePost(id)
      navigate(post?.publication ? `/pub/${post.publication.slug}` : '/dashboard')
    } catch (e) {
      if (e instanceof ApiError) setError(e.message)
    }
  }

  if (error === '404') return <div className="py-24 text-center text-stone-500">404</div>
  if (!post) return <Spinner label={t('common.loading')} />

  const locked = post.premium && !post.accessible

  return (
    <div>
      {post.publication && (
        <div className="py-4" style={{ backgroundColor: post.publication.cover_color }}>
          <div className="mx-auto max-w-3xl px-4">
            <Link
              to={`/pub/${post.publication.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-white/80 hover:text-white"
            >
              <ArrowLeft size={14} /> {post.publication.name}
            </Link>
          </div>
        </div>
      )}

      <article className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {post.premium && (
            <span className="flex items-center gap-1 rounded-full bg-sun-400/20 px-2.5 py-1 font-semibold text-sun-600">
              <Lock size={11} /> {t('post.premium')}
            </span>
          )}
          <span className="text-stone-400">{formatDate(post.created_at, lang)}</span>
        </div>
        <h1 className="mt-3 font-serif text-3xl font-black leading-tight sm:text-4xl">{post.title}</h1>

        {post.author && (
          <div className="mt-5 flex items-center gap-3 border-y border-stone-200 py-4">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white"
              style={{ backgroundColor: post.author.avatar_color }}
            >
              {post.author.name.charAt(0)}
            </span>
            <div>
              <p className="text-sm font-semibold">{post.author.name}</p>
              <p className="text-xs text-stone-500">
                {post.publication?.name} · {t('post.by').toLowerCase()}{' '}
                {post.publication?.name}
              </p>
            </div>
            {user && post.author && user.id === post.author.id && (
              <button
                onClick={removePost}
                className="ml-auto flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-400 hover:bg-red-50 hover:text-red-600"
                title={t('post.delete')}
              >
                <Trash2 size={13} /> {t('post.delete')}
              </button>
            )}
          </div>
        )}

        <p className="mt-6 border-l-4 border-brand-600 pl-4 font-serif text-lg italic text-stone-600">
          {post.excerpt}
        </p>

        {locked ? (
          <div className="relative mt-8 overflow-hidden rounded-2xl border border-sun-400/50 bg-gradient-to-br from-sun-400/10 to-brand-50 p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sun-400 text-white">
              <Lock size={22} />
            </span>
            <h2 className="mt-4 font-serif text-xl font-bold">{t('post.lockedTitle')}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-stone-600">{t('post.lockedDesc')}</p>
            <Link to={`/pub/${post.publication?.slug}`} className="btn-primary mt-5">
              {t('pub.subscribe')}
            </Link>
            <p className="mt-3 text-xs text-stone-500">
              {t('post.lockedLogin')}{' '}
              <Link to={`/login?next=/post/${post.id}`} className="font-semibold text-brand-700 underline">
                {t('nav.login')}
              </Link>
            </p>
          </div>
        ) : (
          <div className="article-body mt-8">{post.content}</div>
        )}
      </article>

      {/* COMMENTS */}
      <section className="mx-auto max-w-3xl px-4 pb-16">
        <h2 className="flex items-center gap-2 font-serif text-xl font-bold">
          <MessageCircle size={18} className="text-brand-700" /> {t('post.comments')} ({comments.length})
        </h2>

        <div className="mt-4 space-y-4">
          {comments.map((c) => (
            <div key={c.id} className="flex gap-3 rounded-xl border border-stone-200 bg-white p-4">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: c.avatar_color }}
              >
                {c.name.charAt(0)}
              </span>
              <div>
                <p className="text-sm font-semibold">
                  {c.name}
                  <span className="ml-2 text-xs font-normal text-stone-400">
                    {formatDate(c.created_at, lang)}
                  </span>
                </p>
                <p className="mt-1 text-sm text-stone-700">{c.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6">
          {user ? (
            <div className="flex gap-2">
              <input
                className="input"
                placeholder={t('post.commentPlaceholder')}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendComment()}
              />
              <button onClick={sendComment} disabled={sending || !newComment.trim()} className="btn-primary shrink-0">
                <Send size={15} /> {t('post.send')}
              </button>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-sm text-stone-500">
              {t('post.loginToComment')}{' '}
              <Link to={`/login?next=/post/${post.id}`} className="font-semibold text-brand-700 underline">
                {t('nav.login')}
              </Link>
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
