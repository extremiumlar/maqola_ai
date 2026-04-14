import { Link } from "react-router-dom";

export default function SiteFooter() {
  const year = new Date().getFullYear();

  const colLink =
    "text-sm text-slate-400 transition hover:text-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500";

  return (
    <footer className="relative mt-auto border-t border-white/[0.06] bg-gradient-to-b from-slate-950/40 to-slate-950">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent"
        aria-hidden
      />
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-lg shadow-indigo-500/20">
                M
              </span>
              <span className="text-lg font-bold text-white">MaqolaAI</span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Mavzu tanlashdan IMRAD tahlilgacha — ilmiy maqola yozish jarayonini bitta zamonaviy
              studioda jamlaydi. Fikr, adabiyot va tahrir bir-biriga ulangan.
            </p>
            <p className="mt-4 text-xs font-medium uppercase tracking-wider text-indigo-400/70">
              Gemini asosidagi yordamchi vosita
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:col-span-2 lg:col-span-7 lg:grid-cols-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                Platforma
              </h3>
              <ul className="mt-4 space-y-3">
                <li>
                  <Link to="/" className={colLink}>
                    Bosh sahifa
                  </Link>
                </li>
                <li>
                  <Link to="/studio" className={colLink}>
                    Studio
                  </Link>
                </li>
                <li>
                  <Link to="/register" className={colLink}>
                    Ro&apos;yxatdan o&apos;tish
                  </Link>
                </li>
                <li>
                  <Link to="/login" className={colLink}>
                    Kirish
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                Hisob
              </h3>
              <ul className="mt-4 space-y-3">
                <li>
                  <Link to="/profile" className={colLink}>
                    Profil
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className={colLink}>
                    Parolni tiklash
                  </Link>
                </li>
              </ul>
            </div>
            <div className="col-span-2 lg:col-span-1">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                Ma&apos;lumot
              </h3>
              <p className="mt-4 text-sm leading-relaxed text-slate-500">
                Loyiha demo va rivojlanish rejimida. Savollar bo&apos;lsa, jamoa bilan bog&apos;laning.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-8 sm:flex-row">
          <p className="text-center text-xs text-slate-500 sm:text-left">
            © {year} MaqolaAI. Barcha huquqlar himoyalangan.
          </p>
          <p className="text-center text-xs text-slate-600 sm:text-right">
            Ochiq va xavfsiz ilmiy yozuv muhiti uchun yaratilgan
          </p>
        </div>
      </div>
    </footer>
  );
}
