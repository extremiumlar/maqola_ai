import { Link } from "react-router-dom";

export default function AuthCard({
  title,
  subtitle,
  children,
  footerText,
  footerLinkText,
  footerLinkTo,
  showFooter = true,
}) {
  return (
    <div className="mx-auto mt-8 w-full max-w-md rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-slate-900/90 to-slate-950 p-6 shadow-2xl">
      <div className="mb-5">
        <p className="text-xs uppercase tracking-widest text-indigo-300">MaqolaAI account</p>
        <h1 className="mt-2 text-2xl font-bold text-white">{title}</h1>
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
      </div>
      {children}
      {showFooter && footerLinkText && footerLinkTo && (
        <p className="mt-5 text-sm text-slate-400">
          {footerText}{" "}
          <Link className="font-semibold text-indigo-300 hover:text-indigo-200" to={footerLinkTo}>
            {footerLinkText}
          </Link>
        </p>
      )}
    </div>
  );
}

