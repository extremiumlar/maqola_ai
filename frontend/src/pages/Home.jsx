import { Link } from "react-router-dom";
import { useAuth } from "../components/auth/AuthContext.jsx";

const painPoints = [
  "Talaba va tadqiqotchilar ko'p vaqtini formatga sarflab, mazmunga kamroq fokus bo'lmoqda.",
  "Mavzu tanlash, adabiyot topish va matnni standartga tushirish bir-biridan uzilib ketadi.",
  "IMRAD talablari va ilmiy uslubni bir joyda nazorat qilish qiyin.",
];

const outcomes = [
  {
    title: "Tezroq boshlash",
    text: "Mavzudan boshlab annotatsiya va dastlabki fikrni soniyalarda olasiz.",
  },
  {
    title: "Yuqori sifat",
    text: "IMRAD tahlili va kalit so'zlar maqolangizni akademik talablarga yaqinlashtiradi.",
  },
  {
    title: "Kamroq stress",
    text: "Jarayon bitta oynada: goya -> matn -> adabiyot -> tahrir -> saqlash.",
  },
];

const steps = [
  "Mavzuni kiriting va AI annotatsiyalardan mosini tanlang",
  "Qisqa ilmiy fikr hamda 5 ta adabiyot ro'yxatini oling",
  "Matnni editor ichida yozing yoki AI tahriridan foydalaning",
  "IMRAD va kalit so'zlar bilan yakuniy draftni tayyorlang",
];

export default function Home() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="space-y-8 pb-8 pt-6">
      <section className="relative overflow-hidden rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-600/20 via-slate-900 to-slate-950 p-8 shadow-2xl">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />

        <p className="inline-flex rounded-full border border-indigo-300/40 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
          Ilmiy ishlar uchun AI yordamchi platforma
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight text-white md:text-5xl">
          Mavzudan tayyor maqolagacha bo'lgan yo'lni bitta platformada yakunlang
        </h1>
        <p className="mt-4 max-w-2xl text-slate-300">
          <strong className="text-white">MaqolaAI</strong> — ilmiy maqola yozish
          jarayonini tezlashtiradigan, tartibga soladigan va natijani kuchaytiradigan
          amaliy vosita. Gemini 2.5 asosida fikr, adabiyot, IMRAD tahlil va tahrir
          bir joyda ishlaydi.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to={isAuthenticated ? "/studio" : "/register"}
            className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            {isAuthenticated ? "Studio'ga o'tish" : "Bepul ro'yxatdan o'tish"}
          </Link>
          <Link
            to="/login"
            className="rounded-xl border border-slate-500 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-300"
          >
            Akkauntga kirish
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {painPoints.map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-300"
          >
            {item}
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="text-2xl font-semibold text-white">Nimaga dolzarb?</h2>
        <p className="mt-3 max-w-3xl text-slate-300">
          Bugun ilmiy ishlar soni oshmoqda, ammo vaqt va sifat talablari birga
          kuchaymoqda. Muammo — kontent yaratishdan ko'ra, uni standartga tushirish
          ko'proq vaqt oladi. MaqolaAI shu bo'shliqni yopadi: siz fikrga fokus
          bo'lasiz, platforma esa strukturani, yordamchi tavsiyalarni va tezkor
          tayyorlovni beradi.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {outcomes.map((item) => (
          <article
            key={item.title}
            className="rounded-2xl border border-emerald-400/20 bg-emerald-500/5 p-5"
          >
            <h3 className="text-lg font-semibold text-emerald-200">{item.title}</h3>
            <p className="mt-2 text-sm text-slate-300">{item.text}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
          <h2 className="text-2xl font-semibold text-white">Qanday ishlaydi?</h2>
          <ul className="mt-4 space-y-3">
            {steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3 text-slate-300">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-400/20 bg-amber-500/5 p-6">
          <h2 className="text-2xl font-semibold text-white">
            Foydalanganlar nimaga erishadi?
          </h2>
          <ul className="mt-4 space-y-2 text-sm text-slate-300">
            <li>- Mavzu bo'yicha fikrni tez shakllantirish</li>
            <li>- Mantiqan tartibli va akademik strukturali matn</li>
            <li>- IMRADga mos takomillashtirilgan versiya</li>
            <li>- Qisqa vaqt ichida topshirishga tayyor draft</li>
          </ul>
          <Link
            to="/studio"
            className="mt-6 inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Men ham sinab ko'raman
          </Link>
        </div>
      </section>
    </div>
  );
}
