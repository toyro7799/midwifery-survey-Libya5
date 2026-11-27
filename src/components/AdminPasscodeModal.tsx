import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, X } from 'lucide-react';
import { verifyAdminPasscode } from '../lib/surveyLogic';

const LOCK_STORAGE_KEY = 'lms_admin_lock_until';
const ATTEMPTS_STORAGE_KEY = 'lms_admin_fail_count';
const LOCK_DURATION_MS = 5 * 60 * 1000;

interface AdminPasscodeModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminPasscodeModal: React.FC<AdminPasscodeModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number>(0);

  useEffect(() => {
    if (!open) {
      setPasscode('');
      setError('');
      return;
    }
    const storedLock = Number(localStorage.getItem(LOCK_STORAGE_KEY) || 0);
    if (storedLock > Date.now()) {
      setLockedUntil(storedLock);
    } else {
      setLockedUntil(0);
    }
  }, [open]);

  const isLocked = lockedUntil > Date.now();
  const remainingMinutes = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 60000));

  const triggerShake = () => {
    setShaking(true);
    setTimeout(() => setShaking(false), 420);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || checking) return;
    if (!passcode.trim()) {
      setError('يرجى إدخال رمز الدخول.');
      triggerShake();
      return;
    }

    setChecking(true);
    setError('');
    try {
      const valid = await verifyAdminPasscode(passcode);
      if (valid) {
        localStorage.removeItem(ATTEMPTS_STORAGE_KEY);
        localStorage.removeItem(LOCK_STORAGE_KEY);
        sessionStorage.setItem('lms_admin_gate', '1');
        onSuccess();
      } else {
        const prev = Number(localStorage.getItem(ATTEMPTS_STORAGE_KEY) || 0) + 1;
        localStorage.setItem(ATTEMPTS_STORAGE_KEY, String(prev));
        if (prev >= 5) {
          const until = Date.now() + LOCK_DURATION_MS;
          localStorage.setItem(LOCK_STORAGE_KEY, String(until));
          localStorage.removeItem(ATTEMPTS_STORAGE_KEY);
          setLockedUntil(until);
          setError('تم إيقاف المحاولات مؤقتاً لمدة 5 دقائق.');
        } else {
          setError(`يبدو أن الرمز غير صحيح، جرّب مرة أخرى (${prev}/5).`);
        }
        triggerShake();
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-gate-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{
              y: 0,
              opacity: 1,
              x: shaking ? [-8, 8, -6, 6, 0] : 0,
            }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="relative z-10 w-full sm:max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-[24px] sm:rounded-[24px] p-6 safe-bottom shadow-[var(--card-shadow)]"
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border-hairline)] mx-auto mb-4 sm:hidden" />

            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-tint)] text-[var(--accent-dark)] flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <h2
                  id="admin-gate-title"
                  className="text-lg font-semibold text-[var(--text-primary)]"
                >
                  بوابة الباحث
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-passcode-input"
                  className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
                >
                  رمز الدخول
                </label>
                <input
                  id="admin-passcode-input"
                  type="password"
                  autoFocus
                  autoComplete="off"
                  disabled={isLocked}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="أدخل رمز الدخول"
                  className="w-full min-h-[48px] px-4 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-base focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              {isLocked ? (
                <p
                  role="alert"
                  className="text-sm text-[var(--status-error)] bg-[var(--status-error)]/10 rounded-xl px-3.5 py-2.5"
                >
                  تم قفل المحاولات مؤقتاً. يرجى المحاولة بعد {remainingMinutes} دقيقة.
                </p>
              ) : (
                error && (
                  <p
                    role="alert"
                    aria-live="polite"
                    className="text-sm text-[var(--status-error)]"
                  >
                    {error}
                  </p>
                )
              )}

              <button
                type="submit"
                disabled={isLocked || checking}
                className="w-full min-h-[48px] rounded-[14px] bg-[var(--accent-dark)] text-white font-medium text-base hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50"
              >
                {checking ? 'جارٍ التحقق...' : 'دخول'}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
