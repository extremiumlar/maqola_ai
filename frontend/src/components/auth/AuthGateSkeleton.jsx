export default function AuthGateSkeleton() {
  return (
    <div className="mx-auto mt-8 max-w-3xl animate-pulse space-y-4">
      <div className="h-8 w-40 rounded-lg bg-slate-800/80" />
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <div className="mb-4 h-4 w-56 rounded bg-slate-800/80" />
        <div className="space-y-3">
          <div className="h-3 w-full rounded bg-slate-800/70" />
          <div className="h-3 w-11/12 rounded bg-slate-800/70" />
          <div className="h-3 w-10/12 rounded bg-slate-800/70" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-28 rounded-2xl border border-white/10 bg-white/5" />
        <div className="h-28 rounded-2xl border border-white/10 bg-white/5" />
        <div className="h-28 rounded-2xl border border-white/10 bg-white/5" />
      </div>
    </div>
  );
}
