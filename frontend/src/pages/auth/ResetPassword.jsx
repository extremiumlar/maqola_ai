import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { confirmPasswordReset } from "../../api.js";
import {
  clearPasswordResetToken,
  readPasswordResetToken,
  savePasswordResetToken,
} from "../../lib/passwordResetStorage.js";
import AuthCard from "./AuthCard.jsx";

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const [resetToken, setResetToken] = useState(() => {
    return location.state?.resetToken || readPasswordResetToken() || "";
  });

  useEffect(() => {
    const t = location.state?.resetToken;
    if (t) {
      savePasswordResetToken(t);
      setResetToken(t);
    }
  }, [location.state?.resetToken]);

  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirm) {
      setError("Parollar bir xil emas.");
      return;
    }
    if (!resetToken) {
      setError("Tiklash seansi yo'q. Avval «Parolni tiklash»dan kodingizni kiriting.");
      return;
    }
    setLoading(true);
    try {
      await confirmPasswordReset({ resetToken, newPassword });
      clearPasswordResetToken();
      navigate("/login", { replace: true, state: { passwordResetOk: true } });
    } catch (err) {
      setError(err.message || "Parolni yangilab bo'lmadi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Yangi parol"
      subtitle="Yangi parolingizni kiriting."
      showFooter={false}
    >
      {!resetToken ? (
        <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          Tiklash yakunlanmagan.{" "}
          <Link className="font-semibold text-indigo-300 hover:text-indigo-200" to="/forgot-password">
            Parolni tiklash
          </Link>{" "}
          sahifasida email va konsoldagi kodni kiriting.
        </p>
      ) : (
        <form className="space-y-3" onSubmit={onSubmit}>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Yangi parol</label>
            <input
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              type="password"
              required
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
              placeholder="Parol"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Parolni tasdiqlang</label>
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              type="password"
              required
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
              placeholder="Parolni takrorlang"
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
            {loading ? "Saqlanmoqda..." : "Parolni saqlash"}
          </button>
        </form>
      )}
      <p className="mt-5 text-sm text-slate-400">
        <Link className="font-semibold text-indigo-300 hover:text-indigo-200" to="/login">
          Kirishga qaytish
        </Link>
      </p>
    </AuthCard>
  );
}
