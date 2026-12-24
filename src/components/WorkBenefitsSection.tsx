import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BadgePercent,
  Check,
  Copy,
  ExternalLink,
  Settings2,
  Smartphone,
  Tag,
  X,
} from 'lucide-react';
import { WorkHolderId, WorkWelfareConfig } from '../types/home';
import { isSafeHttpUrl } from '../utils/workHealthStore';
import {
  DEFAULT_BENEFITS_APP_NAME,
  DEFAULT_EPASSI_APP_NAME,
  DEFAULT_EPASSI_PORTAL_URL,
} from '../utils/workWelfareStore';

export interface WorkBenefitsSectionProps {
  holder: WorkHolderId;
  companyName?: string;
  config: WorkWelfareConfig;
  readOnly?: boolean;
  compactMobile?: boolean;
  onSaveConfig?: (config: WorkWelfareConfig) => Promise<void>;
}

export const WorkBenefitsSection: React.FC<WorkBenefitsSectionProps> = ({
  holder,
  companyName,
  config,
  readOnly = false,
  compactMobile = false,
  onSaveConfig,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [cfgCompany, setCfgCompany] = useState('');
  const [cfgDiscountsApp, setCfgDiscountsApp] = useState('');
  const [cfgDiscountsUrl, setCfgDiscountsUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const effectiveCompany = config.companyName || companyName || '';
  const discountsApp = config.discountsAppName || DEFAULT_BENEFITS_APP_NAME;
  const discountsPortalUrl = isSafeHttpUrl(config.discountsPortalUrl)
    ? config.discountsPortalUrl!
    : undefined;

  function handleCopy(key: string, value: string) {
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    });
  }

  function openConfigModal() {
    setFeedbackError(null);
    setCfgCompany(effectiveCompany);
    setCfgDiscountsApp(discountsApp);
    setCfgDiscountsUrl(config.discountsPortalUrl || '');
    setConfigModalOpen(true);
  }

  async function handleSubmitConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!onSaveConfig || readOnly) return;
    const trimmedUrl = cfgDiscountsUrl.trim();
    if (trimmedUrl && !isSafeHttpUrl(trimmedUrl)) {
      setFeedbackError('Inserisci un link valido che inizi con http:// o https://.');
      return;
    }
    setSaving(true);
    setFeedbackError(null);
    try {
      await onSaveConfig({
        holder,
        companyName: cfgCompany.trim(),
        welfareAppName: config.welfareAppName || DEFAULT_EPASSI_APP_NAME,
        welfarePortalUrl: isSafeHttpUrl(config.welfarePortalUrl)
          ? config.welfarePortalUrl!
          : DEFAULT_EPASSI_PORTAL_URL,
        discountsAppName: cfgDiscountsApp.trim() || DEFAULT_BENEFITS_APP_NAME,
        discountsPortalUrl: trimmedUrl || undefined,
        annualTargetEur: config.annualTargetEur,
        notes: config.notes,
      });
      setConfigModalOpen(false);
    } catch {
      setFeedbackError('Salvataggio impostazioni non riuscito.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={compactMobile ? 'space-y-3' : 'space-y-3.5'}>
      <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-500/30 bg-gradient-to-br from-indigo-50/85 via-white to-sky-50/60 dark:from-indigo-950/35 dark:via-slate-900 dark:to-sky-950/20 p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/12 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 flex items-center justify-center shrink-0">
              <BadgePercent className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Benefits & Sconti Aziendali
              </h3>
              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {effectiveCompany ? `${effectiveCompany} · ` : ''}
                Convenzioni e offerte dedicate
              </p>
            </div>
          </div>

          {!readOnly && onSaveConfig && (
            <button
              type="button"
              onClick={openConfigModal}
              aria-label="Impostazioni app Benefits"
              className="min-h-[36px] px-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white/90 dark:bg-slate-800/85 text-slate-700 dark:text-slate-200 hover:border-indigo-400 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Settings2 className="w-3.5 h-3.5 shrink-0" />
              <span>Configura</span>
            </button>
          )}
        </div>

        {/* Dedicated Benefits App Card */}
        <div className="rounded-xl border border-indigo-200/90 dark:border-indigo-500/30 bg-white/90 dark:bg-slate-900/75 p-3.5 flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
                  {discountsApp}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-indigo-100/90 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[9.5px] font-bold uppercase tracking-wide leading-none">
                  Sconti
                </span>
              </div>
              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-snug">
                App iPhone dedicata a sconti, convenzioni e agevolazioni aziendali.
                Separata dal credito welfare gestito su Epassi Italia.
              </p>
              {discountsPortalUrl && (
                <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-300 truncate pt-0.5">
                  {discountsPortalUrl}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            {discountsPortalUrl && (
              <a
                href={discountsPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Apri portale ${discountsApp}`}
                title={`Apri ${discountsApp}`}
                className="w-8 h-8 rounded-lg border border-indigo-200/80 dark:border-indigo-500/35 bg-indigo-50/80 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 inline-flex items-center justify-center hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => handleCopy('discountsApp', discountsApp)}
              aria-label={`Copia nome app ${discountsApp}`}
              title="Copia nome app"
              className="w-8 h-7 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 inline-flex items-center justify-center hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              {copiedKey === 'discountsApp' ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        {!discountsPortalUrl && (
          <div className="flex items-start gap-2 rounded-xl border border-dashed border-indigo-200/90 dark:border-indigo-500/30 bg-white/70 dark:bg-slate-900/45 px-3 py-2.5 text-[11.5px] text-slate-600 dark:text-slate-300">
            <Tag className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-300 shrink-0 mt-0.5" />
            <span>
              Puoi aggiungere il link web del portale sconti dal pulsante <strong>Configura</strong> per aprirlo rapidamente da qui.
            </span>
          </div>
        )}
      </div>

      {configModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => !saving && setConfigModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Impostazioni Benefits e sconti"
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Configura app Benefits
                </h3>
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  aria-label="Chiudi"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitConfig} className="p-4 space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Azienda
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    value={cfgCompany}
                    onChange={(e) => setCfgCompany(e.target.value)}
                    placeholder="Es. Nome azienda"
                    className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35 focus:border-indigo-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    App Sconti (iPhone)
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    value={cfgDiscountsApp}
                    onChange={(e) => setCfgDiscountsApp(e.target.value)}
                    placeholder={DEFAULT_BENEFITS_APP_NAME}
                    className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35 focus:border-indigo-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Portale Sconti (URL opz.)
                  </span>
                  <input
                    type="url"
                    maxLength={240}
                    value={cfgDiscountsUrl}
                    onChange={(e) => setCfgDiscountsUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/35 focus:border-indigo-500"
                  />
                </label>

                {feedbackError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {feedbackError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfigModalOpen(false)}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[42px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white dark:text-stone-950 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Salvataggio...' : 'Salva'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
