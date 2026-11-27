import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Shield } from 'lucide-react';
import { MidwiferyLogo } from '../MidwiferyLogo';

interface WelcomeScreenProps {
  onStart: () => void;
  onOpenPrivacy: () => void;
  onSecretTrigger: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onStart,
  onOpenPrivacy,
  onSecretTrigger,
}) => {
  return (
    <div className="min-h-[100dvh] flex flex-col justify-between bg-[var(--bg-canvas)] safe-top safe-bottom">
      <header className="w-full max-w-4xl mx-auto px-5 py-4 flex items-center justify-between">
        <MidwiferyLogo onSecretTrigger={onSecretTrigger} size="md" showTitle />
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs sm:text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
        >
          <Shield className="w-4 h-4" />
          <span>سياسة الخصوصية</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-8">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
          className="w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-7 sm:p-12 shadow-[var(--card-shadow)] text-center"
        >
          <div className="flex justify-center mb-6">
            <MidwiferyLogo onSecretTrigger={onSecretTrigger} size="lg" showTitle={false} />
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight mb-4 [text-wrap:balance]">
            رحلة القبالة في ليبيا
          </h1>

          <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-lg mx-auto mb-8">
            دراسة علمية سرية — 12 إلى 15 دقيقة
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[var(--text-secondary)] mb-9">
            <span>مشاركة طوعية</span>
            <span aria-hidden="true">·</span>
            <span>سرية تامة</span>
            <span aria-hidden="true">·</span>
            <span>بدون أسماء شخصية</span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={onStart}
            className="w-full sm:w-auto sm:min-w-[240px] min-h-[52px] px-8 rounded-[14px] bg-[var(--accent-dark)] text-white font-semibold text-base inline-flex items-center justify-center gap-3 hover:opacity-95 transition-opacity shadow-sm"
          >
            <span>ابدأ</span>
            <ArrowLeft className="w-5 h-5" />
          </motion.button>
        </motion.section>
      </main>

      <footer className="w-full max-w-4xl mx-auto px-5 py-4 text-center text-xs text-[var(--text-secondary)]">
        <p>للقابلات وأطباء النساء والتوليد والتمريض وأعضاء هيئة التدريس وصناع القرار الصحي</p>
      </footer>
    </div>
  );
};
