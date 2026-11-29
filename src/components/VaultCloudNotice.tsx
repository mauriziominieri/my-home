import React, { useEffect, useState } from 'react';
import { Check, CloudOff, Copy, ExternalLink, X } from 'lucide-react';
import firestoreRulesRaw from '../../firestore.rules?raw';
import { subscribeVaultCloudStatus, VaultCloudStatus } from '../utils/documentVault';

const CONSOLE_RULES_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0721850501/firestore/databases/ai-studio-30a168e3-8158-474f-b9f2-f717d7220314/rules';

export function VaultCloudNotice() {
  const [status, setStatus] = useState<VaultCloudStatus>('idle');
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return subscribeVaultCloudStatus((next) => {
      setStatus(next);
      if (next === 'ok') setDismissed(false);
    });
  }, []);

  if (status !== 'rules-required' || dismissed) return null;

  async function handleCopyRules() {
    try {
      await navigator.clipboard.writeText(firestoreRulesRaw);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="px-4 sm:px-5 py-2.5 bg-sky-50 dark:bg-sky-500/10 border-b border-sky-200 dark:border-sky-500/30 text-xs text-sky-900 dark:text-sky-100 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-start sm:items-center gap-2 min-w-0">
        <CloudOff className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5 sm:mt-0" />
        <span>
          Per sincronizzare e scaricare i PDF caricati anche su <strong>altri dispositivi</strong>, pubblica una volta le regole aggiornate di <code className="font-mono text-sky-700 dark:text-sky-200">vaultFiles</code> su Firebase Console (nel frattempo i file restano salvati in locale su questo browser).
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
        <button
          type="button"
          onClick={() => void handleCopyRules()}
          className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 md:px-2.5 md:py-1 text-xs md:text-[11px] font-semibold bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 rounded-lg md:rounded-md transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Regole copiate!' : 'Copia firestore.rules'}</span>
        </button>
        <a
          href={CONSOLE_RULES_URL}
          target="_blank"
          rel="noreferrer"
          className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 md:px-2.5 md:py-1 text-xs md:text-[11px] font-semibold bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-700 rounded-lg md:rounded-md transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 md:w-3 md:h-3" />
          <span>Apri Firebase Rules</span>
        </a>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Chiudi avviso regole Firestore"
          className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 inline-flex items-center justify-center md:p-1 text-sky-700/70 hover:text-sky-900 dark:text-sky-200/70 dark:hover:text-sky-100 rounded-lg"
        >
          <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
        </button>
      </div>
    </div>
  );
}
