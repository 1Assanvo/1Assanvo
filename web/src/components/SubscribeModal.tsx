import React, { useState } from 'react'
import { X, Smartphone, CreditCard, CheckCircle2, Loader2 } from 'lucide-react'
import { api, ApiError, PAYMENT_METHODS, PLANS } from '../api'
import { useLang, formatXOF, DictKey } from '../i18n'
import { useAuth } from '../auth'
import { useNavigate } from 'react-router-dom'

const METHOD_META: Record<string, { icon: 'mobile' | 'card'; color: string }> = {
  orange_money: { icon: 'mobile', color: '#f97316' },
  mtn_momo: { icon: 'mobile', color: '#facc15' },
  moov_money: { icon: 'mobile', color: '#2563eb' },
  wave: { icon: 'mobile', color: '#0ea5e9' },
  card: { icon: 'card', color: '#334155' },
}

export default function SubscribeModal({
  publication,
  plan,
  onClose,
  onSubscribed,
}: {
  publication: { slug: string; name: string }
  plan: 'free' | 'monthly' | 'yearly'
  onClose: () => void
  onSubscribed: () => void
}) {
  const { t, lang } = useLang()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [method, setMethod] = useState<string>('orange_money')
  const [phone, setPhone] = useState('')
  const [state, setState] = useState<'form' | 'paying' | 'done'>('form')
  const [error, setError] = useState<string | null>(null)

  const price = PLANS[plan].price

  const pay = async () => {
    setError(null)
    if (!user) {
      navigate(`/login?next=/pub/${publication.slug}`)
      return
    }
    setState('paying')
    try {
      await api.subscribe(publication.slug, {
        plan,
        method: price > 0 ? method : undefined,
        phone: price > 0 && method !== 'card' ? phone : undefined,
      })
      setState('done')
      onSubscribed()
    } catch (e) {
      setState('form')
      setError(e instanceof ApiError ? e.message : t('auth.errorGeneric'))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-serif text-xl font-bold">{publication.name}</h3>
            <p className="mt-0.5 text-sm text-stone-500">
              {plan === 'free'
                ? t('sub.freeDesc')
                : `${t(`pub.${plan}` as DictKey)} — ${formatXOF(price, lang)} ${plan === 'monthly' ? t('pub.perMonth') : t('pub.perYear')}`}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-stone-400 hover:bg-stone-100">
            <X size={20} />
          </button>
        </div>

        {state === 'done' ? (
          <div className="mt-6 flex flex-col items-center py-6 text-center">
            <CheckCircle2 size={48} className="text-brand-600" />
            <p className="mt-3 font-serif text-lg font-bold">{t('sub.successTitle')}</p>
            <p className="mt-1 text-sm text-stone-500">{t('sub.successDesc')}</p>
            <button onClick={onClose} className="btn-primary mt-5">
              {t('sub.close')}
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {price > 0 && (
              <>
                <div>
                  <p className="label">{t('sub.chooseMethod')}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {PAYMENT_METHODS.map((m) => (
                      <button
                        key={m}
                        onClick={() => setMethod(m)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${
                          method === m
                            ? 'border-brand-600 bg-brand-50 text-brand-900'
                            : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                        }`}
                      >
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: METHOD_META[m].color }}
                        >
                          {METHOD_META[m].icon === 'mobile' ? <Smartphone size={14} /> : <CreditCard size={14} />}
                        </span>
                        {t(`sub.method.${m}` as DictKey)}
                      </button>
                    ))}
                  </div>
                </div>
                {method !== 'card' && (
                  <div>
                    <label className="label">{t('sub.phone')}</label>
                    <input
                      className="input"
                      placeholder="+225 07 00 00 00 00"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

            <button
              onClick={pay}
              disabled={state === 'paying' || !user}
              className="btn-primary w-full"
            >
              {state === 'paying' ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> {t('sub.paying')}
                </>
              ) : price > 0 ? (
                `${t('sub.pay')} ${formatXOF(price, lang)}`
              ) : (
                t('sub.freeJoin')
              )}
            </button>
            {!user && (
              <p className="text-center text-xs text-stone-400">
                {t('post.lockedLogin')}{' '}
                <button className="font-semibold text-brand-700 underline" onClick={() => navigate(`/login?next=/pub/${publication.slug}`)}>
                  {t('nav.login')}
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
