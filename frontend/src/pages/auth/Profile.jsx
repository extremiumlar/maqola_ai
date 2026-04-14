import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../components/auth/AuthContext.jsx";

export default function Profile() {
  const { user, updateProfile, changePassword } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileOk, setProfileOk] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdOk, setPwdOk] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      setEmail(user.email || "");
    }
  }, [user]);

  if (!user) return null;

  const onProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileOk(false);
    setProfileLoading(true);
    try {
      await updateProfile({ fullName: fullName.trim(), email: email.trim().toLowerCase() });
      setProfileMsg("Profil yangilandi.");
      setProfileOk(true);
    } catch (err) {
      setProfileMsg(err.message || "Xatolik.");
      setProfileOk(false);
    } finally {
      setProfileLoading(false);
    }
  };

  const onPasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdMsg("");
    setPwdOk(false);
    if (newPassword !== confirmPassword) {
      setPwdMsg("Yangi parollar bir xil emas.");
      return;
    }
    setPwdLoading(true);
    try {
      await changePassword({ oldPassword, newPassword });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdMsg("Parol o'zgartirildi.");
      setPwdOk(true);
    } catch (err) {
      setPwdMsg(err.message || "Xatolik.");
      setPwdOk(false);
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <div className="mx-auto mt-8 max-w-3xl space-y-6">
      <section className="rounded-3xl border border-indigo-400/20 bg-gradient-to-r from-indigo-600/15 via-slate-900 to-slate-950 p-6">
        <p className="text-xs uppercase tracking-widest text-indigo-300">Shaxsiy profil</p>
        <h1 className="mt-2 text-3xl font-bold text-white">{user.fullName}</h1>
        <p className="mt-1 text-slate-300">{user.email}</p>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="text-lg font-semibold text-white">Profilni tahrirlash</h2>
        <p className="mt-1 text-xs text-slate-400">Ism va email serverda saqlanadi.</p>
        <form className="mt-4 space-y-3" onSubmit={onProfileSubmit}>
          <div>
            <label className="mb-1 block text-xs text-slate-400">To&apos;liq ism</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              type="text"
              required
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Email</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
            />
          </div>
          {profileMsg && (
            <p
              className={`rounded-lg px-3 py-2 text-xs ${
                profileOk ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"
              }`}
            >
              {profileMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={profileLoading}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {profileLoading ? "Saqlanmoqda..." : "Profilni saqlash"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="text-lg font-semibold text-white">Parolni o&apos;zgartirish</h2>
        <p className="mt-1 text-xs text-slate-400">
          Yangi parol talablarga mos bo&apos;lishi kerak (uzunlik va xavfsizlik).
        </p>
        <form className="mt-4 space-y-3" onSubmit={onPasswordSubmit}>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Joriy parol</label>
            <input
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              type="password"
              required
              autoComplete="current-password"
              placeholder="Joriy parol"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Yangi parol</label>
            <input
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              type="password"
              required
              autoComplete="new-password"
              placeholder="Parol"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Yangi parolni tasdiqlang</label>
            <input
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              type="password"
              required
              autoComplete="new-password"
              placeholder="Parolni takrorlang"
              className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
            />
          </div>
          {pwdMsg && (
            <p
              className={`rounded-lg px-3 py-2 text-xs ${
                pwdOk ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"
              }`}
            >
              {pwdMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={pwdLoading}
            className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {pwdLoading ? "Saqlanmoqda..." : "Parolni yangilash"}
          </button>
        </form>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-xs text-slate-400">A&apos;zolik boshlangan sana</p>
          <p className="mt-2 text-sm text-slate-200">
            {new Date(user.joinedAt).toLocaleDateString()}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-xs text-slate-400">Holat</p>
          <p className="mt-2 text-sm font-semibold text-emerald-300">Faol</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-xs text-slate-400">Keyingi qadam</p>
          <Link
            to="/studio"
            className="mt-2 inline-block text-sm font-semibold text-indigo-300 hover:text-indigo-200"
          >
            Studio&apos;ga o&apos;tish
          </Link>
        </div>
      </section>
    </div>
  );
}
