import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../components/auth/AuthContext.jsx";
import AuthCard from "./AuthCard.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState("");

  const nextPath = location.state?.from || "/studio";

  useEffect(() => {
    if (!location.state?.passwordResetOk) return;
    setInfo("Parol yangilandi. Endi yangi parol bilan kiring.");
    const rest = { ...(location.state || {}) };
    delete rest.passwordResetOk;
    navigate(location.pathname, { replace: true, state: rest });
  }, [location.pathname, location.state, navigate]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login({ email, password });
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err.message || "Kirishda xatolik.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Kirish"
      subtitle="Profilingizga kirib, maqola studioda ishlashni boshlang."
      footerText="Akkauntingiz yo'qmi?"
      footerLinkText="Ro'yxatdan o'tish"
      footerLinkTo="/register"
    >
      <form className="space-y-3" onSubmit={onSubmit}>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Email</label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            required
            className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
            placeholder="you@example.com"
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="block text-xs text-slate-400">Parol</label>
            <Link
              to="/forgot-password"
              className="shrink-0 text-xs font-medium text-indigo-300 hover:text-indigo-200"
            >
              Parolni tiklash
            </Link>
          </div>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            required
            placeholder="Parol"
            className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
          />
        </div>
        {info && (
          <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{info}</p>
        )}
        {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Kirilmoqda..." : "Kirish"}
        </button>
      </form>
      <p className="mt-3 text-xs text-slate-500">
        Demo uchun avval{" "}
        <Link to="/register" className="text-indigo-300 hover:text-indigo-200">
          ro'yxatdan o'ting
        </Link>
        .
      </p>
    </AuthCard>
  );
}

