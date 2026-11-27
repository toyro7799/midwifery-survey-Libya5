import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Share2 } from 'lucide-react';
import { ProgressHeader } from './ProgressHeader';

interface ThankYouScreenProps {
  onSecretTrigger: () => void;
}

const CONFETTI_PARTICLES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const dist = 68 + (i % 3) * 24;
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    color: i % 3 === 0 ? '#2A9D8F' : i % 3 === 1 ? '#5FBFA9' : '#E9C46A',
    size: i % 2 === 0 ? 8 : 6,
    delay: (i % 4) * 0.04,
  };
});

export const ThankYouScreen: React.FC<ThankYouScreenProps> = ({ onSecretTrigger }) => {
  const [showConfetti, setShowConfetti] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 2100);
    return () => clearTimeout(timer);
  }, []);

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
      <ProgressHeader onSecretTrigger={onSecretTrigger} />

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-7 sm:p-10 shadow-[var(--card-shadow)] text-center space-y-6"
        >
          <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
            {showConfetti &&
              CONFETTI_PARTICLES.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ opacity: 0.95, scale: 0.4, x: 0, y: 0 }}
                  animate={{ opacity: 0, scale: 1, x: p.x, y: p.y }}
                  transition={{ duration: 1.4, delay: p.delay, ease: 'easeOut' }}
                  style={{
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.color,
                  }}
                  className="absolute rounded-full pointer-events-none"
                  aria-hidden="true"
                />
              ))}

            <motion.div
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 16 }}
              className="w-20 h-20 rounded-full bg-[var(--bg-tint)] border-2 border-[var(--accent-primary)] flex items-center justify-center"
            >
              <svg viewBox="0 0 36 36" className="w-10 h-10 text-[var(--accent-primary)]" fill="none">
                <motion.path
                  d="M8 18.5L14.5 25L28 11.5"
                  stroke="currentColor"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: 0.15, ease: 'easeOut' }}
                />
              </svg>
            </motion.div>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              شكراً لك على وقتك وعطائك 💚
            </h1>
            <p className="text-[15px] leading-7 text-[var(--text-secondary)]">
              مشاركتك تُسهم مباشرة في تطوير رعاية الأمومة ومهنة القبالة في ليبيا. إجاباتك محفوظة بسرية تامة وتُستخدم لأغراض البحث العلمي فقط.
            </p>
          </div>

          <div className="pt-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={handleShare}
              className="w-full sm:w-auto min-h-[48px] px-6 rounded-[14px] bg-[var(--accent-dark)] text-white font-medium text-sm inline-flex items-center justify-center gap-2 hover:opacity-95"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? 'تم نسخ الرابط لمشاركته' : 'مشاركة الرابط مع زميل/زميلة'}</span>
            </motion.button>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
