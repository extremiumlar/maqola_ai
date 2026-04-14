import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { requestPasswordReset, verifyPasswordResetCode } from "../../api.js";
import { clearPasswordResetToken, savePasswordResetToken } from "../../lib/passwordResetStorage.js";
import AuthCard from "./AuthCard.jsx";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onEmailSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const normalized = email.trim().toLowerCase();
    clearPasswordResetToken();
    try {
      await requestPasswordReset({ email: normalized });
      setEmail(normalized);
      setStep("code");
    } catch (err) {
      setError(err.message || "So'rovda xatolik.");
    } finally {
      setLoading(false);
    }
  };

  const onCodeSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const digitsOnly = code.replace(/\D/g, "").slice(0, 6);
      const data = await verifyPasswordResetCode({ email, code: digitsOnly });
      if (!data.resetToken) {
        setError("Javobda tiklash belgisi yo'q.");
        return;
      }
      savePasswordResetToken(data.resetToken);
      navigate("/reset-password", { replace: true, state: { resetToken: data.resetToken } });
    } catch (err) {
      setError(err.message || "Kodni tekshirib bo'lmadi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Parolni tiklash"
      subtitle={
        step === "email"
          ? "Ro'yxatdan o'tgan emailingizni kiriting."
          : "Server konsolida chop etilgan kodni kiriting."
      }
      footerText="Parolingiz esingdami?"
      footerLinkText="Kirish"
      footerLinkTo="/login"
    >
      {step === "email" ? (
        <form className="space-y-3" onSubmit={onEmailSubmit}>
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
          {error && (
            <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Yuborilmoqda..." : "Davom etish"}
          </button>
        </form>
      ) : (
        <form className="space-y-3" onSubmit={onCodeSubmit}>
          <p className="rounded-lg bg-slate-800/80 px-3 py-2 text-xs text-slate-300">
            Django server terminalida{" "}
            <span className="font-mono text-indigo-200">kod:</span> qatoridagi{" "}
            <strong className="text-white">6 raqamni</strong> kiriting. Boshidagi nollarni
            yozmasangiz ham bo&apos;ladi (masalan <span className="font-mono">000847</span> uchun{" "}
            <span className="font-mono">847</span> yetarli). Faqat{" "}
            <code className="text-slate-400">DEBUG=True</code> va email ro&apos;yxatda bo&apos;lsa kod
            chiqadi.
          </p>
          <p className="text-xs text-slate-500">
            Email: <span className="text-slate-300">{email}</span>{" "}
            <button
              type="button"
              className="text-indigo-300 hover:text-indigo-200"
              onClick={() => {
                setStep("email");
                setCode("");
                setError("");
              }}
            >
              O'zgartirish
            </button>
          </p>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Tasdiqlash kodi</label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              required
              autoComplete="one-time-code"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 font-mono text-sm tracking-widest text-slate-100 outline-none focus:border-indigo-400"
              placeholder="000000"
            />
          </div>
          {error && (
            <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Tekshirilmoqda..." : "Kodni tasdiqlash"}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
