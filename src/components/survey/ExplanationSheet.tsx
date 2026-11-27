import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lightbulb, X } from 'lucide-react';

interface ExplanationSheetProps {
  open: boolean;
  code: string;
  explanation: string;
  onClose: () => void;
}

export const ExplanationSheet: React.FC<ExplanationSheetProps> = ({
  open,
  code,
  explanation,
  onClose,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="explanation-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="relative z-10 w-full sm:max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-[24px] sm:rounded-[24px] p-6 safe-bottom shadow-[var(--card-shadow)]"
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border-hairline)] mx-auto mb-4 sm:hidden" />

            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] text-[var(--accent-primary)] flex items-center justify-center">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <h3
                  id="explanation-title"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  شرح مبسط ({code})
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق الشرح"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-[15px] leading-7 text-[var(--text-primary)] bg-[var(--bg-subtle)]/70 rounded-2xl p-4">
              {explanation}
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full min-h-[48px] rounded-[14px] bg-[var(--accent-dark)] text-white font-medium text-sm hover:opacity-95 active:scale-[0.98] transition-all"
            >
              فهمت
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
