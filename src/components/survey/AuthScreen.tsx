import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Copy, ExternalLink, LogIn } from 'lucide-react';
import { detectInAppBrowser } from '../../lib/surveyLogic';
import { ProgressHeader } from './ProgressHeader';

interface AuthScreenProps {
  onGoogleSignIn: () => Promise<void>;
  onBack: () => void;
  onSecretTrigger: () => void;
  loading: boolean;
  error: string | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onGoogleSignIn,
  onBack,
  onSecretTrigger,
  loading,
  error,
}) => {
  const [copied, setCopied] = useState(false);

  const inApp = useMemo(
    () =>
      detectInAppBrowser(
        typeof navigator !== 'undefined' ? navigator.userAgent : ''
      ),
    []
  );

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const androidIntentUrl = useMemo(() => {
    if (!currentUrl) return '#';
    const stripped = currentUrl.replace(/^https?:\/\//, '');
    return `intent://${stripped}#Intent;scheme=https;action=android.intent.action.VIEW;end`;
  }, [currentUrl]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)]">
      <ProgressHeader onSecretTrigger={onSecretTrigger} />

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-6 sm:p-8 shadow-[var(--card-shadow)] space-y-6"
        >
          {inApp.isInApp ? (
            <div className="space-y-5 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[var(--bg-subtle)] text-[var(--accent-dark)] flex items-center justify-center mx-auto">
                <ExternalLink className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                  لفتح الاستبيان، افتح الرابط في المتصفح (Chrome / Safari)
                </h1>
                <p className="text-sm leading-6 text-[var(--text-secondary)]">
                  أنت تتصفح الآن من داخل تطبيق {inApp.appName}. تسجيل الدخول بحساب Google يتطلب فتح الرابط في متصفح الهاتف الخارجي.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {inApp.isAndroid && (
                  <a
                    href={androidIntentUrl}
                    className="w-full min-h-[48px] px-5 rounded-[14px] bg-[var(--accent-dark)] text-white font-medium text-sm inline-flex items-center justify-center gap-2 hover:opacity-95"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>فتح في المتصفح</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full min-h-[48px] px-5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium text-sm inline-flex items-center justify-center gap-2 hover:bg-[var(--bg-tint)] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[var(--accent-primary)]" />
                      <span>تم نسخ الرابط بنجاح</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>نسخ الرابط</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[var(--bg-tint)] text-[var(--accent-primary)] flex items-center justify-center mx-auto">
                <LogIn className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <h1 className="text-xl sm:text-[22px] font-semibold text-[var(--text-primary)]">
                  التحقق السريع قبل البدء
                </h1>
                <p className="text-sm sm:text-[15px] leading-7 text-[var(--text-secondary)]">
                  يُستخدم حساب Google لمنع المشاركة المكررة فقط؛ لن يظهر بريدك الإلكتروني مع إجاباتك إطلاقاً.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="text-sm text-[var(--status-error)] bg-[var(--status-error)]/10 rounded-xl px-4 py-3 text-right"
                >
                  {error}
                </div>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                disabled={loading}
                onClick={onGoogleSignIn}
                className="w-full min-h-[52px] px-5 rounded-[14px] bg-[var(--accent-dark)] text-white font-semibold text-base inline-flex items-center justify-center gap-3 hover:opacity-95 disabled:opacity-60 transition-opacity shadow-sm"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#FFFFFF"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{loading ? 'جارٍ تسجيل الدخول...' : 'المتابعة باستخدام Google'}</span>
              </motion.button>

              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] px-4 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة إلى الموافقة المستنيرة</span>
              </button>
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
};
