import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "./auth/AuthContext.jsx";

const navClass = ({ isActive }) =>
  [
    "rounded-lg px-3 py-2 text-sm font-medium transition",
    isActive
      ? "bg-white/10 text-white shadow-sm ring-1 ring-white/10"
      : "text-slate-400 hover:bg-white/5 hover:text-white",
  ].join(" ");

export default function SiteHeader() {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const onLogout = async () => {
    setMobileOpen(false);
    try {
      await logout();
    } catch {
      /* ignore */
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-slate-950/75 shadow-[0_1px_0_0_rgba(99,102,241,0.12)] backdrop-blur-xl">
      <div className="mx-auto flex h-[4.25rem] w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="group flex shrink-0 items-center gap-2.5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/20 transition group-hover:shadow-indigo-500/40">
            M
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-base font-bold tracking-tight text-white sm:text-lg">MaqolaAI</span>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.2em] text-indigo-300/80 sm:block">
              ilmiy yozuv
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Asosiy menyu">
          <NavLink to="/" className={navClass} end>
            Bosh sahifa
          </NavLink>
          <NavLink to="/studio" className={navClass}>
            Studio
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink to="/profile" className={navClass}>
                Profil
              </NavLink>
              <span className="mx-1 hidden h-6 w-px bg-white/10 lg:block" aria-hidden />
              <span className="hidden max-w-[10rem] truncate rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-100 lg:inline-block">
                {user?.fullName}
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="ml-1 rounded-lg border border-slate-600/80 bg-slate-900/50 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800/80"
              >
                Chiqish
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navClass}>
                Kirish
              </NavLink>
              <NavLink
                to="/register"
                className="ml-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500"
              >
                Ro&apos;yxatdan o&apos;tish
              </NavLink>
            </>
          )}
        </nav>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 md:hidden"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Menyuni yopish" : "Menyuni ochish"}
          onClick={() => setMobileOpen((o) => !o)}
        >
          {mobileOpen ? (
            <span className="text-lg leading-none">×</span>
          ) : (
            <span className="flex flex-col gap-1.5" aria-hidden>
              <span className="block h-0.5 w-5 rounded-full bg-current" />
              <span className="block h-0.5 w-5 rounded-full bg-current" />
              <span className="block h-0.5 w-5 rounded-full bg-current" />
            </span>
          )}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/[0.06] bg-slate-950/95 px-4 py-4 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobil menyu">
            <NavLink to="/" className={navClass} end onClick={() => setMobileOpen(false)}>
              Bosh sahifa
            </NavLink>
            <NavLink to="/studio" className={navClass} onClick={() => setMobileOpen(false)}>
              Studio
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/profile" className={navClass} onClick={() => setMobileOpen(false)}>
                  Profil
                </NavLink>
                <p className="px-3 py-2 text-xs text-indigo-200/90">{user?.fullName}</p>
                <button
                  type="button"
                  onClick={onLogout}
                  className="rounded-lg border border-slate-600 px-3 py-2.5 text-left text-sm font-medium text-slate-200"
                >
                  Chiqish
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navClass} onClick={() => setMobileOpen(false)}>
                  Kirish
                </NavLink>
                <NavLink
                  to="/register"
                  className="mt-1 rounded-lg bg-indigo-600 px-3 py-2.5 text-center text-sm font-semibold text-white"
                  onClick={() => setMobileOpen(false)}
                >
                  Ro&apos;yxatdan o&apos;tish
                </NavLink>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
