import React from 'react';
import { motion } from 'motion/react';
import { LogOut } from 'lucide-react';
import { SectionId } from '../../types/survey';
import { MidwiferyLogo } from '../MidwiferyLogo';

interface ProgressHeaderProps {
  onSecretTrigger: () => void;
  sectionProgress?: Record<SectionId, { total: number; current: number; pct: number }>;
  activeSection?: SectionId;
  userPhoto?: string | null;
  userName?: string | null;
  onSwitchAccount?: () => void;
}

const SECTION_NAMES: Record<SectionId, string> = {
  A: 'أ',
  B: 'ب',
  C: 'ج',
  D: 'د',
};

export const ProgressHeader: React.FC<ProgressHeaderProps> = ({
  onSecretTrigger,
  sectionProgress,
  activeSection,
  userPhoto,
  userName,
  onSwitchAccount,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-hairline)]">
      <div className="max-w-3xl mx-auto px-4 py-1.5 flex items-center justify-between gap-4">
        <MidwiferyLogo onSecretTrigger={onSecretTrigger} size="sm" showTitle />

        {userName && onSwitchAccount && (
          <div className="flex items-center gap-2 shrink-0">
            {userPhoto ? (
              <img
                src={userPhoto}
                alt={userName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-[var(--border-hairline)]"
              />
            ) : null}
            <span className="hidden sm:inline text-xs text-[var(--text-secondary)] max-w-[130px] truncate">
              {userName}
            </span>
            <button
              type="button"
              onClick={onSwitchAccount}
              title="تبديل الحساب / تسجيل الخروج"
              aria-label="تبديل الحساب أو تسجيل الخروج"
              className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xl hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">تبديل الحساب</span>
            </button>
          </div>
        )}
      </div>

      {sectionProgress && (
        <div
          className="max-w-3xl mx-auto px-4 pb-2 grid grid-cols-4 gap-2"
          aria-label="تقدم الاستبيان حسب الأقسام"
        >
          {(['A', 'B', 'C', 'D'] as SectionId[]).map((sec) => {
            const info = sectionProgress[sec];
            const isCurrent = activeSection === sec;
            return (
              <div key={sec} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] leading-none">
                  <span
                    className={
                      isCurrent
                        ? 'font-semibold text-[var(--accent-dark)]'
                        : 'text-[var(--text-secondary)]'
                    }
                  >
                    {sec} ({SECTION_NAMES[sec]})
                  </span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {info.pct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-[var(--accent-primary)]"
                    initial={false}
                    animate={{ width: `${info.pct}%` }}
                    transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </header>
  );
};
