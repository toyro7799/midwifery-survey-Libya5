import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, LogOut, Share2 } from 'lucide-react';
import { ProgressHeader } from './ProgressHeader';

interface AlreadyParticipatedScreenProps {
  userName?: string | null;
  userPhoto?: string | null;
  onSwitchAccount: () => void;
  onSecretTrigger: () => void;
}

export const AlreadyParticipatedScreen: React.FC<AlreadyParticipatedScreenProps> = ({
  userName,
  userPhoto,
  onSwitchAccount,
  onSecretTrigger,
}) => {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'رحلة القبالة في ليبيا',
          text: 'شارك في دراسة علمية سرية حول القبالة والرعاية المتمركزة حول المرأة في ليبيا',
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)]">
      <ProgressHeader
        onSecretTrigger={onSecretTrigger}
        userName={userName}
        userPhoto={userPhoto}
        onSwitchAccount={onSwitchAccount}
      />

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-7 sm:p-10 shadow-[var(--card-shadow)] text-center space-y-5"
        >
          <div className="w-14 h-14 rounded-2xl bg-[var(--bg-tint)] text-[var(--accent-primary)] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
            شكراً، لقد شاركتَ مسبقاً، نقدّر وقتك 💚
          </h1>

          <p className="text-sm sm:text-[15px] leading-7 text-[var(--text-secondary)]">
            تم تسجيل مشاركتك بنجاح من هذا الحساب مسبقاً، ولضمان دقة النتائج العلمية يُسمح بمشاركة واحدة لكل حساب.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[48px] px-5 rounded-[14px] bg-[var(--accent-dark)] text-white font-medium text-sm inline-flex items-center justify-center gap-2 hover:opacity-95"
            >
              <Share2 className="w-4 h-4" />
              <span>{copied ? 'تم نسخ رابط الدراسة' : 'مشاركة الرابط مع زميل/زميلة'}</span>
            </button>

            <button
              type="button"
              onClick={onSwitchAccount}
              className="min-h-[48px] px-5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] font-medium text-sm inline-flex items-center justify-center gap-2 hover:text-[var(--text-primary)]"
            >
              <LogOut className="w-4 h-4" />
              <span>تبديل الحساب</span>
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
