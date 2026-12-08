import React from 'react';
import { Lock, Mail, Sparkles } from 'lucide-react';
import { auth } from '../firebase';

interface AccessUnlockBannerProps {
  isSignedIn: boolean;
  isGmailConnected?: boolean;
  onSignIn?: () => void;
  onConnectGmail?: () => void;
  unlockedFeatures: string[];
  gmailFeatures?: string[];
  pageName: string;
  warmSurface?: boolean;
}

export function AccessUnlockBanner({
  isSignedIn,
  onSignIn,
  unlockedFeatures,
  gmailFeatures,
  pageName,
  warmSurface = false,
}: AccessUnlockBannerProps) {
  const hasGmailExtras = Boolean(gmailFeatures && gmailFeatures.length > 0);
  const authenticatedEmail = auth.currentUser?.email?.trim() || '';

  if (isSignedIn) {
    return null;
  }

  return (
    <div
      className={`rounded-xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shadow-xs dark:shadow-none border ${
        warmSurface
          ? 'bg-white/95 dark:bg-spesa-card/95 border-stone-200 dark:border-spesa-border-strong'
          : 'bg-white/95 dark:bg-slate-900/85 border-sky-200 dark:border-sky-500/35'
      }`}
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded-md border ${
              warmSurface
                ? 'bg-stone-100 dark:bg-spesa-subtle text-stone-700 dark:text-stone-300 border-stone-300 dark:border-spesa-border-strong'
                : 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30'
            }`}
          >
            <Lock className="w-3 h-3" />
            Sola Lettura
          </span>
          <span
            className={`font-semibold ${
              warmSurface ? 'text-stone-900 dark:text-stone-100' : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {authenticatedEmail
              ? `Account ${authenticatedEmail} connesso in sola lettura per ${pageName}`
              : `Accedi con Google per sbloccare tutte le funzioni in ${pageName}`}
          </span>
        </div>

        <ul
          className={`flex flex-wrap gap-x-4 gap-y-1 text-[11px] ${
            warmSurface ? 'text-stone-600 dark:text-stone-300' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {unlockedFeatures.map((feat) => (
            <li key={feat} className="inline-flex items-center gap-1.5">
              <Sparkles
                className={`w-3 h-3 shrink-0 ${
                  warmSurface ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'
                }`}
              />
              <span>{feat}</span>
            </li>
          ))}
        </ul>

        {hasGmailExtras && gmailFeatures && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300/95 pt-0.5">
            <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              In più, dalla barra in alto puoi collegare <strong>Gmail</strong>: {gmailFeatures.join(' · ')}
            </span>
          </div>
        )}
      </div>

      {onSignIn && !authenticatedEmail && (
        <button
          type="button"
          onClick={onSignIn}
          className="min-h-[44px] md:min-h-0 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2.5 md:py-2 text-xs font-semibold text-slate-900 dark:text-stone-950 bg-slate-50 hover:bg-slate-100 dark:bg-stone-100 dark:hover:bg-white border border-slate-300 rounded-xl md:rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
        >
          <svg
            className="w-3.5 h-3.5 shrink-0"
            viewBox="0 0 48 48"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <span>Accedi con Google</span>
        </button>
      )}
    </div>
  );
}
