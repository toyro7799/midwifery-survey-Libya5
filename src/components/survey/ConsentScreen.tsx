import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, FileCheck2 } from 'lucide-react';
import { CONSENT_CONTENT } from '../../data/questions';
import { ProgressHeader } from './ProgressHeader';

interface ConsentScreenProps {
  onAccept: () => void;
  onBack: () => void;
  onSecretTrigger: () => void;
}

export const ConsentScreen: React.FC<ConsentScreenProps> = ({
  onAccept,
  onBack,
  onSecretTrigger,
}) => {
  const [checked, setChecked] = useState(false);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)]">
      <ProgressHeader onSecretTrigger={onSecretTrigger} />

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-4 sm:py-8 pb-24">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-5 sm:p-8 shadow-[var(--card-shadow)] space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--bg-tint)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <h1 className="text-lg sm:text-[22px] font-semibold text-[var(--text-primary)] leading-snug">
              {CONSENT_CONTENT.title}
            </h1>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {CONSENT_CONTENT.blocks.map((block) => (
              <div key={block.heading} className="py-3 first:pt-1 last:pb-1 space-y-1">
                <h2 className="text-xs sm:text-sm font-semibold text-[var(--accent-dark)]">
                  {block.heading}
                </h2>
                <p className="text-[13.5px] sm:text-[15px] leading-6 sm:leading-7 text-[var(--text-secondary)]">
                  {block.body}
                </p>
              </div>
            ))}
          </div>

          <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            onClick={() => setChecked((v) => !v)}
            className={`w-full text-right p-4 rounded-2xl border transition-colors flex items-start gap-3 min-h-[52px] ${
              checked
                ? 'bg-[var(--bg-tint)] border-[var(--accent-primary)]'
                : 'bg-[var(--bg-subtle)]/60 border-[var(--border-hairline)] hover:border-[var(--accent-primary)]/50'
            }`}
          >
            <span
              className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                checked
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-surface)] border-[var(--text-secondary)]/40'
              }`}
              aria-hidden="true"
            >
              {checked && (
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none">
                  <motion.path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.24, ease: 'easeOut' }}
                  />
                </svg>
              )}
            </span>
            <span className="text-[15px] font-medium leading-relaxed text-[var(--text-primary)]">
              {CONSENT_CONTENT.declaration}
            </span>
          </button>
        </motion.div>
      </main>

      <footer className="sticky bottom-0 z-20 bg-[var(--bg-canvas)]/95 backdrop-blur-md border-t border-[var(--border-hairline)] safe-bottom">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] px-4 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] font-medium text-sm inline-flex items-center gap-2 hover:text-[var(--text-primary)]"
          >
            <ArrowRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <motion.button
            type="button"
            whileTap={checked ? { scale: 0.98 } : undefined}
            disabled={!checked}
            onClick={onAccept}
            className="flex-1 sm:flex-none sm:min-w-[190px] min-h-[48px] px-6 rounded-[14px] bg-[var(--accent-dark)] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
          >
            <span>متابعة</span>
            <ArrowLeft className="w-4 h-4" />
          </motion.button>
        </div>
      </footer>
    </div>
  );
};
