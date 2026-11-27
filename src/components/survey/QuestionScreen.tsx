import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Lightbulb,
  MessageSquareQuote,
  Send,
  Stethoscope,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import {
  AXIS_LABELS,
  LIKERT_OPTIONS,
  SECTION_INTROS,
} from '../../data/questions';
import {
  getModuleForRole,
  getSectionProgress,
  isQuestionRequired,
  StepItem,
  validateQuestionAnswer,
} from '../../lib/surveyLogic';
import { SectionId, SurveyAnswers } from '../../types/survey';
import { ExplanationSheet } from './ExplanationSheet';
import { ProgressHeader } from './ProgressHeader';

interface QuestionScreenProps {
  steps: StepItem[];
  currentIndex: number;
  direction: 1 | -1;
  answers: SurveyAnswers;
  userName?: string | null;
  userPhoto?: string | null;
  submitting: boolean;
  submitError: string | null;
  onUpdateAnswer: <K extends keyof SurveyAnswers>(key: K, val: SurveyAnswers[K]) => void;
  onGoToStep: (index: number, dir: 1 | -1) => void;
  onSubmit: () => void;
  onSwitchAccount?: () => void;
  onSecretTrigger: () => void;
}

const SECTION_ICONS: Record<SectionId, React.ReactNode> = {
  A: <UserCheck className="w-6 h-6" />,
  B: <ClipboardList className="w-6 h-6" />,
  C: <Stethoscope className="w-6 h-6" />,
  D: <MessageSquareQuote className="w-6 h-6" />,
};

export const QuestionScreen: React.FC<QuestionScreenProps> = ({
  steps,
  currentIndex,
  direction,
  answers,
  userName,
  userPhoto,
  submitting,
  submitError,
  onUpdateAnswer,
  onGoToStep,
  onSubmit,
  onSwitchAccount,
  onSecretTrigger,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeIndex = Math.max(0, Math.min(currentIndex, steps.length - 1));
  const currentStep = steps[safeIndex];
  const sectionProgress = getSectionProgress(steps, safeIndex);

  useEffect(() => {
    setValidationError(null);
    setExplanationOpen(false);
    return () => {
      if (autoAdvanceRef.current) {
        clearTimeout(autoAdvanceRef.current);
        autoAdvanceRef.current = null;
      }
    };
  }, [safeIndex]);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const handleNext = () => {
    if (autoAdvanceRef.current) {
      clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }

    if (currentStep.kind === 'question' && currentStep.question) {
      const check = validateQuestionAnswer(currentStep.question, answers);
      if (!check.valid) {
        setValidationError(check.message ?? 'يرجى استكمال الإجابة.');
        return;
      }
    }

    if (safeIndex < steps.length - 1) {
      onGoToStep(safeIndex + 1, 1);
    }
  };

  const handlePrev = () => {
    if (autoAdvanceRef.current) {
      clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
    if (safeIndex > 0) {
      onGoToStep(safeIndex - 1, -1);
    }
  };

  const handleSelectSingle = (field: keyof SurveyAnswers, value: number) => {
    setValidationError(null);
    onUpdateAnswer(field, value as SurveyAnswers[typeof field]);
    if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    autoAdvanceRef.current = setTimeout(() => {
      if (safeIndex < steps.length - 1) {
        onGoToStep(safeIndex + 1, 1);
      }
    }, 350);
  };

  const autoResizeTextarea = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.max(110, el.scrollHeight)}px`;
  };

  const q = currentStep.question;
  const required = q ? isQuestionRequired(q, answers.a1_role) : true;
  const activeModule = getModuleForRole(answers.a1_role);
  const totalQuestions = steps.filter((s) => s.kind === 'question').length;
  const currentQuestionNum =
    steps.slice(0, safeIndex + 1).filter((s) => s.kind === 'question').length;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)]">
      <ProgressHeader
        onSecretTrigger={onSecretTrigger}
        sectionProgress={sectionProgress}
        activeSection={currentStep.section}
        userName={userName}
        userPhoto={userPhoto}
        onSwitchAccount={onSwitchAccount}
      />

      {isOffline && (
        <div
          role="status"
          className="bg-[var(--status-warning)]/20 text-[var(--text-primary)] px-4 py-2 text-xs text-center flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>الاتصال ضعيف أو منقطع — إجاباتك محفوظة محلياً تلقائياً.</span>
        </div>
      )}

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 sm:py-10 flex flex-col justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentStep.key}
            initial={{ opacity: 0, x: direction > 0 ? -24 : 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction > 0 ? 24 : -24 }}
            transition={{ duration: 0.26, ease: 'easeOut' }}
            className="w-full"
          >
            {currentStep.kind === 'intro' && currentStep.section && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-7 sm:p-10 shadow-[var(--card-shadow)] text-center space-y-5">
                <div className="w-14 h-14 rounded-2xl bg-[var(--bg-tint)] text-[var(--accent-primary)] flex items-center justify-center mx-auto">
                  {SECTION_ICONS[currentStep.section]}
                </div>
                <p className="text-xs font-medium text-[var(--accent-primary)]">
                  {SECTION_INTROS[currentStep.section].hint}
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] [text-wrap:balance]">
                  {currentStep.section === 'C'
                    ? activeModule === 'C1'
                      ? 'القسم الثالث (C1): الواقع السريري ومعوقات بيئة العمل'
                      : 'القسم الثالث (C2): الرؤية الاستراتيجية والسياسات'
                    : SECTION_INTROS[currentStep.section].title}
                </h1>
                <p className="text-sm sm:text-base leading-7 text-[var(--text-secondary)] max-w-lg mx-auto">
                  {SECTION_INTROS[currentStep.section].subtitle}
                </p>
              </section>
            )}

            {currentStep.kind === 'question' && q && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-5 sm:p-8 shadow-[var(--card-shadow)] space-y-6">
                {/* Question top metadata + simplified explanation trigger */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--accent-dark)] tabular-nums">
                        {q.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        سؤال {currentQuestionNum} من {totalQuestions}
                      </span>
                      {!required && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--accent-primary)] font-medium">
                            اختياري
                          </span>
                        </>
                      )}
                    </div>
                    {q.axis && (
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {AXIS_LABELS[q.axis]}
                      </p>
                    )}
                  </div>

                  {q.explanation && (
                    <button
                      type="button"
                      onClick={() => setExplanationOpen(true)}
                      className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-tint)] text-[var(--accent-dark)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Lightbulb className="w-4 h-4 text-[var(--accent-primary)]" />
                      <span>شرح مبسط</span>
                    </button>
                  )}
                </div>

                {/* Question Prompt */}
                <h1 className="text-[20px] sm:text-[22px] font-semibold leading-[1.7] text-[var(--text-primary)]">
                  {q.prompt}
                </h1>

                {/* Single choice cards */}
                {q.kind === 'single' && q.options && (
                  <div className="space-y-2.5" role="radiogroup" aria-label={q.prompt}>
                    {q.options.map((opt, idx) => {
                      const selected =
                        answers[q.id as keyof SurveyAnswers] === opt.value;
                      return (
                        <motion.button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, delay: idx * 0.04 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() =>
                            handleSelectSingle(q.id as keyof SurveyAnswers, opt.value)
                          }
                          className={`w-full min-h-[52px] px-4 py-3.5 rounded-[14px] border text-right flex items-center justify-between gap-3 transition-colors ${
                            selected
                              ? 'bg-[var(--bg-tint)] border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                              : 'bg-[var(--bg-canvas)]/50 border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-7 h-7 rounded-lg text-xs font-semibold tabular-nums flex items-center justify-center shrink-0 ${
                                selected
                                  ? 'bg-[var(--accent-primary)] text-white'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {opt.value}
                            </span>
                            <span className="text-[15px] leading-relaxed">
                              {opt.label}
                            </span>
                          </div>

                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                              selected
                                ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white'
                                : 'border-[var(--border-hairline)]'
                            }`}
                            aria-hidden="true"
                          >
                            {selected && (
                              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none">
                                <motion.path
                                  d="M5 13l4 4L19 7"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  initial={{ pathLength: 0 }}
                                  animate={{ pathLength: 1 }}
                                  transition={{ duration: 0.2 }}
                                />
                              </svg>
                            )}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                )}

                {/* Likert 1-5: vertical cards on mobile, horizontal 5-col on wide */}
                {q.kind === 'likert' && (
                  <div
                    className="grid grid-cols-1 md:grid-cols-5 gap-2.5"
                    role="radiogroup"
                    aria-label={q.prompt}
                  >
                    {LIKERT_OPTIONS.map((opt, idx) => {
                      const selected =
                        answers[q.id as keyof SurveyAnswers] === opt.value;
                      return (
                        <motion.button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, delay: idx * 0.04 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() =>
                            handleSelectSingle(q.id as keyof SurveyAnswers, opt.value)
                          }
                          className={`min-h-[54px] md:min-h-[104px] px-4 py-3 rounded-[14px] border flex md:flex-col items-center justify-between md:justify-center gap-2 text-right md:text-center transition-colors ${
                            selected
                              ? 'bg-[var(--bg-tint)] border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                              : 'bg-[var(--bg-canvas)]/50 border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50'
                          }`}
                        >
                          <div className="flex md:flex-col items-center gap-3 md:gap-2">
                            <span
                              className={`w-8 h-8 rounded-xl text-sm font-bold tabular-nums flex items-center justify-center shrink-0 ${
                                selected
                                  ? 'bg-[var(--accent-primary)] text-white'
                                  : 'bg-[var(--bg-subtle)] text-[var(--accent-dark)]'
                              }`}
                            >
                              {opt.value}
                            </span>
                            <span className="text-sm leading-snug">{opt.label}</span>
                          </div>

                          {selected && (
                            <span className="md:hidden w-5 h-5 rounded-full bg-[var(--accent-primary)] text-white flex items-center justify-center shrink-0">
                              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none">
                                <motion.path
                                  d="M5 13l4 4L19 7"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  initial={{ pathLength: 0 }}
                                  animate={{ pathLength: 1 }}
                                  transition={{ duration: 0.2 }}
                                />
                              </svg>
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                )}

                {/* A8 optional pair */}
                {q.kind === 'a8_pair' && (
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="a8-participant-code"
                        className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
                      >
                        رمز المشارك (اختياري)
                      </label>
                      <input
                        id="a8-participant-code"
                        type="text"
                        maxLength={200}
                        value={answers.a8_participant_code ?? ''}
                        onChange={(e) =>
                          onUpdateAnswer('a8_participant_code', e.target.value)
                        }
                        placeholder="مثال: LY-104 (اتركه فارغاً إن لم يوجد)"
                        className="w-full min-h-[48px] px-4 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-base focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="a8-institution-type"
                        className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
                      >
                        نوع المؤسسة (اختياري)
                      </label>
                      <input
                        id="a8-institution-type"
                        type="text"
                        maxLength={200}
                        value={answers.a8_institution_type ?? ''}
                        onChange={(e) =>
                          onUpdateAnswer('a8_institution_type', e.target.value)
                        }
                        placeholder="مثال: مستشفى تعليمي / مركز رعاية أولية"
                        className="w-full min-h-[48px] px-4 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-base focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* D1 three separate inputs */}
                {q.kind === 'barriers_3' && (
                  <div className="space-y-3.5">
                    {[0, 1, 2].map((idx) => {
                      const barriers = answers.d1_barriers ?? ['', '', ''];
                      const val = barriers[idx] ?? '';
                      return (
                        <div key={idx}>
                          <label
                            htmlFor={`d1-barrier-${idx}`}
                            className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                          >
                            معوق {idx + 1} {idx === 0 ? '(إلزامي)' : '(اختياري)'}
                          </label>
                          <textarea
                            id={`d1-barrier-${idx}`}
                            rows={2}
                            maxLength={600}
                            value={val}
                            onInput={(e) => autoResizeTextarea(e.currentTarget)}
                            onChange={(e) => {
                              setValidationError(null);
                              const next: [string, string, string] = [
                                barriers[0] ?? '',
                                barriers[1] ?? '',
                                barriers[2] ?? '',
                              ];
                              next[idx] = e.target.value;
                              onUpdateAnswer('d1_barriers', next);
                            }}
                            placeholder={`اكتب المعوق ${idx + 1} باختصار...`}
                            className="w-full min-h-[76px] p-3.5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-[15px] leading-relaxed resize-none focus:border-[var(--accent-primary)] focus:outline-none"
                          />
                          <div className="text-left text-[11px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                            {val.length} / 600
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* D2-D4 auto-growing textarea */}
                {q.kind === 'textarea' && (
                  <div>
                    <textarea
                      id={`textarea-${q.id}`}
                      rows={4}
                      maxLength={q.maxLength ?? 2000}
                      value={String(answers[q.id as keyof SurveyAnswers] ?? '')}
                      onInput={(e) => autoResizeTextarea(e.currentTarget)}
                      onChange={(e) => {
                        setValidationError(null);
                        onUpdateAnswer(
                          q.id as keyof SurveyAnswers,
                          e.target.value as SurveyAnswers[keyof SurveyAnswers]
                        );
                      }}
                      placeholder="اكتب رأيك هنا بوضوح (يدعم الإدخال الصوتي من لوحة المفاتيح)..."
                      className="w-full min-h-[130px] p-4 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-[15px] leading-7 resize-none focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mt-1.5 tabular-nums">
                      <span>
                        {required
                          ? `الحد الأدنى ${q.minLength ?? 10} أحرف`
                          : 'اختياري لهذه الفئة'}
                      </span>
                      <span>
                        {String(answers[q.id as keyof SurveyAnswers] ?? '').trim().length} /{' '}
                        {q.maxLength ?? 2000}
                      </span>
                    </div>
                  </div>
                )}

                {validationError && (
                  <p
                    role="alert"
                    aria-live="polite"
                    className="text-sm text-[var(--status-error)] bg-[var(--status-error)]/10 rounded-xl px-4 py-2.5"
                  >
                    {validationError}
                  </p>
                )}
              </section>
            )}

            {/* Review screen */}
            {currentStep.kind === 'review' && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-6 sm:p-9 shadow-[var(--card-shadow)] space-y-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[var(--bg-tint)] text-[var(--accent-primary)] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                    أنت على وشك الانتهاء
                  </h1>
                  <p className="text-sm sm:text-[15px] leading-7 text-[var(--text-secondary)] max-w-md mx-auto">
                    تم استكمال جميع أقسام الاستبيان ({activeModule === 'C1' ? 'الوحدة السريرية C1' : 'وحدة السياسات والتعليم C2'}). يمكنك المراجعة بالرجوع أو إرسال إجاباتك الآن.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto text-sm">
                  <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5">
                    <div className="text-xs text-[var(--text-secondary)]">عدد الأسئلة</div>
                    <div className="text-lg font-bold text-[var(--accent-dark)] tabular-nums mt-0.5">
                      {totalQuestions}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5">
                    <div className="text-xs text-[var(--text-secondary)]">المسار</div>
                    <div className="text-lg font-bold text-[var(--accent-dark)] tabular-nums mt-0.5">
                      {activeModule}
                    </div>
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="text-sm text-[var(--status-error)] bg-[var(--status-error)]/10 rounded-xl px-4 py-3 text-right"
                  >
                    {submitError}
                  </div>
                )}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  disabled={submitting}
                  onClick={onSubmit}
                  className="w-full sm:w-auto sm:min-w-[240px] min-h-[52px] px-8 rounded-[14px] bg-[var(--accent-dark)] text-white font-semibold text-base inline-flex items-center justify-center gap-2.5 hover:opacity-95 disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'جارٍ إرسال إجاباتك...' : 'إرسال إجاباتي'}</span>
                </motion.button>
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Sticky bottom navigation */}
      <footer className="sticky bottom-0 z-20 bg-[var(--bg-canvas)]/95 backdrop-blur-md border-t border-[var(--border-hairline)] safe-bottom">
        <div className="max-w-3xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={safeIndex === 0 || submitting}
            onClick={handlePrev}
            className="min-h-[44px] px-4 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] font-medium text-sm inline-flex items-center gap-2 hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          {currentStep.kind !== 'review' && (
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[44px] px-6 rounded-[14px] bg-[var(--accent-dark)] text-white font-medium text-sm inline-flex items-center gap-2 hover:opacity-95 active:scale-[0.98] transition-all"
            >
              <span>{currentStep.kind === 'intro' ? 'بدء القسم' : 'التالي'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </footer>

      {q?.explanation && (
        <ExplanationSheet
          open={explanationOpen}
          code={q.code}
          explanation={q.explanation}
          onClose={() => setExplanationOpen(false)}
        />
      )}
    </div>
  );
};
