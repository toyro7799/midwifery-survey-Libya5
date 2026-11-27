import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ open, onClose }) => {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="relative z-10 w-full sm:max-w-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-[24px] sm:rounded-[24px] p-6 safe-bottom shadow-[var(--card-shadow)] max-h-[85dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-tint)] text-[var(--accent-primary)] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h2 id="privacy-title" className="text-lg font-semibold text-[var(--text-primary)]">
                  سياسة الخصوصية وحماية البيانات
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق سياسة الخصوصية"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm leading-7 text-[var(--text-secondary)]">
              <p>
                <strong className="text-[var(--text-primary)] font-semibold">ما الذي نجمعه:</strong>{' '}
                نجمع فقط إجاباتك على بنود الاستبيان العلمي، وتاريخ الموافقة، ومدة التعبئة التقريبية.
              </p>
              <p>
                <strong className="text-[var(--text-primary)] font-semibold">حساب Google:</strong>{' '}
                يُستخدم تسجيل الدخول بـ Google للتحقق من المشاركة ومنع التكرار فقط. لا يُحفظ بريدك الإلكتروني أو اسمك داخل استمارة الإجابات، بل يُسجل معرّف تقني وبريد مموّه في سجل منفصل لمنع التكرار.
              </p>
              <p>
                <strong className="text-[var(--text-primary)] font-semibold">حقوقك والسرية:</strong>{' '}
                لا يمكن لأي مشارك آخر الاطلاع على إجاباتك، وتُستخدم البيانات المجمّعة لأغراض البحث العلمي وتطوير خدمات القبالة في ليبيا فقط.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full min-h-[48px] rounded-[14px] bg-[var(--accent-dark)] text-white font-medium text-sm hover:opacity-95 active:scale-[0.98] transition-all"
            >
              فهمت
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
