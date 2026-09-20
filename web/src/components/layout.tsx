import React from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Compass, LayoutDashboard, LogOut, PenLine, Globe } from 'lucide-react'
import { useLang } from '../i18n'
import { useAuth } from '../auth'

export function Navbar() {
  const { t, lang, setLang } = useLang()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-800 text-white">
            <Compass size={20} />
          </span>
          <span className="font-serif text-lg font-bold leading-none tracking-tight">
            Knowledge<span className="text-brand-700"> Explorer</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <NavLink
            to="/explore"
            className={({ isActive }) =>
              `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-100 hover:text-ink'}`
            }
          >
            {t('nav.explore')}
          </NavLink>
          {user && (
            <>
              <NavLink
                to="/dashboard"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-100 hover:text-ink'}`
                }
              >
                <LayoutDashboard size={15} /> {t('nav.dashboard')}
              </NavLink>
              <NavLink
                to="/create-publication"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-100 hover:text-ink'}`
                }
              >
                <PenLine size={15} /> {t('nav.create')}
              </NavLink>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
            className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            title={lang === 'fr' ? 'Switch to English' : 'Passer en français'}
          >
            <Globe size={14} />
            {lang === 'fr' ? 'FR → EN' : 'EN → FR'}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-2 rounded-full bg-stone-100 py-1 pl-1 pr-3 text-sm font-medium sm:flex">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: user.avatar_color || '#16a34a' }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </span>
                {user.name.split(' ')[0]}
              </span>
              <button
                onClick={() => {
                  logout()
                  navigate('/')
                }}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm text-stone-500 hover:bg-stone-100 hover:text-ink"
                title={t('nav.logout')}
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="btn-primary !px-4 !py-2">
                {t('nav.signup')}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  const { t } = useLang()
  return (
    <footer className="mt-16 border-t border-stone-200 bg-brand-950 text-brand-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Compass size={18} className="text-sun-400" />
              <span className="font-serif text-lg font-bold text-white">Knowledge Explorer</span>
            </div>
            <p className="mt-2 max-w-md text-sm text-brand-100/70">{t('footer.tagline')}</p>
          </div>
          <div className="text-sm text-brand-100/70">
            <p>{t('footer.made')}</p>
            <p className="mt-1">© {new Date().getFullYear()} Knowledge Explorer. {t('footer.rights')}</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
