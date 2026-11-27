import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AdminPasscodeModal } from '../components/AdminPasscodeModal';
import { PrivacyModal } from '../components/PrivacyModal';
import { AlreadyParticipatedScreen } from '../components/survey/AlreadyParticipatedScreen';
import { AuthScreen } from '../components/survey/AuthScreen';
import { ConsentScreen } from '../components/survey/ConsentScreen';
import { ProgressHeader } from '../components/survey/ProgressHeader';
import { QuestionScreen } from '../components/survey/QuestionScreen';
import { ThankYouScreen } from '../components/survey/ThankYouScreen';
import { WelcomeScreen } from '../components/survey/WelcomeScreen';
import {
  clearDraft,
  clearPendingConsent,
  loadDraft,
  loadPendingConsent,
  saveDraft,
  savePendingConsent,
} from '../lib/draftStorage';
import {
  auth,
  checkAlreadyParticipated,
  checkRedirectSignIn,
  signInWithGoogle,
  signOutUser,
  submitSurveyResponse,
} from '../lib/firebase';
import { buildSurveySteps, validateAllAnswers } from '../lib/surveyLogic';
import { SurveyAnswers } from '../types/survey';

type Stage =
  | 'loading'
  | 'welcome'
  | 'consent'
  | 'auth'
  | 'already_participated'
  | 'survey'
  | 'thank_you';

export const SurveyPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const autostart = searchParams.get('autostart') === '1';

  const [stage, setStage] = useState<Stage>(autostart ? 'survey' : 'loading');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [consentAtIso, setConsentAtIso] = useState<string | null>(() => {
    return loadPendingConsent()?.consentAtIso ?? (autostart ? new Date().toISOString() : null);
  });
  const [startedAtMs, setStartedAtMs] = useState<number>(() => Date.now());
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<SurveyAnswers>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [adminGateOpen, setAdminGateOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const steps = useMemo(() => buildSurveySteps(answers.a1_role), [answers.a1_role]);

  // Handle Google redirect result on mobile browsers
  useEffect(() => {
    checkRedirectSignIn().catch(() => {});
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (autostart) {
      setStage('survey');
      return;
    }

    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        const pending = loadPendingConsent();
        setStage((prev) => {
          if (prev === 'thank_you') return 'thank_you';
          if (prev === 'consent' || prev === 'auth') return prev;
          return pending?.accepted ? 'auth' : 'welcome';
        });
        return;
      }

      try {
        const participated = await checkAlreadyParticipated(currentUser.uid);
        if (participated) {
          setStage('already_participated');
          return;
        }
      } catch {
        // If offline when checking, fall through to draft/consent check
      }

      const draft = await loadDraft(currentUser.uid);
      const pending = loadPendingConsent();
      if (draft && draft.consentAccepted) {
        setAnswers(draft.answers ?? {});
        setCurrentIndex(draft.currentStepIndex ?? 0);
        setStartedAtMs(draft.startedAtMs ?? Date.now());
        setConsentAtIso(draft.consentAtIso ?? new Date().toISOString());
        setStage('survey');
      } else if (pending?.accepted || consentAtIso) {
        const iso = pending?.consentAtIso ?? consentAtIso ?? new Date().toISOString();
        setConsentAtIso(iso);
        setStartedAtMs(Date.now());
        setStage('survey');
      } else {
        setStage('consent');
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autostart]);

  // Auto-save draft whenever answers or step index changes
  useEffect(() => {
    if (stage !== 'survey') return;
    const uid = user?.uid ?? 'local-preview';
    saveDraft({
      uid,
      consentAccepted: true,
      consentAtIso: consentAtIso ?? new Date().toISOString(),
      startedAtMs,
      currentStepIndex: currentIndex,
      answers,
      updatedAtMs: Date.now(),
    });
  }, [stage, user?.uid, consentAtIso, startedAtMs, currentIndex, answers]);

  const handleAcceptConsent = () => {
    const iso = new Date().toISOString();
    setConsentAtIso(iso);
    savePendingConsent(iso);
    if (user) {
      setStartedAtMs(Date.now());
      setStage('survey');
    } else {
      setStage('auth');
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('تم إغلاق نافذة تسجيل الدخول قبل إتمامها.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('تعذر الاتصال بالشبكة، يرجى التحقق من الإنترنت والمحاولة مرة أخرى.');
      } else {
        setAuthError('تعذر تسجيل الدخول باستخدام Google. جرّب فتح الرابط في متصفح الهاتف.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    await signOutUser();
    setAnswers({});
    setCurrentIndex(0);
    setStage('auth');
  };

  const handleUpdateAnswer = useCallback(
    <K extends keyof SurveyAnswers>(key: K, val: SurveyAnswers[K]) => {
      setAnswers((prev) => ({ ...prev, [key]: val }));
    },
    []
  );

  const handleGoToStep = useCallback((idx: number, dir: 1 | -1) => {
    setDirection(dir);
    setCurrentIndex(idx);
  }, []);

  const handleSubmit = async () => {
    setSubmitError(null);
    const fullCheck = validateAllAnswers(answers);
    if (!fullCheck.valid) {
      setSubmitError(fullCheck.message ?? 'يرجى استكمال جميع الأسئلة الإلزامية.');
      if (fullCheck.firstInvalidId) {
        const targetIdx = steps.findIndex(
          (s) => s.question?.id === fullCheck.firstInvalidId
        );
        if (targetIdx >= 0) {
          setDirection(-1);
          setCurrentIndex(targetIdx);
        }
      }
      return;
    }

    if (!user) {
      setStage('auth');
      return;
    }

    setSubmitting(true);
    try {
      const durationMin = Math.max(0.5, (Date.now() - startedAtMs) / 60000);
      const consentDate = consentAtIso ? new Date(consentAtIso) : new Date();
      await submitSurveyResponse({
        user,
        answers,
        consentAt: consentDate,
        durationMin,
      });
      await clearDraft(user.uid);
      clearPendingConsent();
      setStage('thank_you');
    } catch (err: unknown) {
      const msg = (err as { code?: string; message?: string })?.code ?? '';
      if (msg === 'permission-denied') {
        // Double check if already participated
        const participated = await checkAlreadyParticipated(user.uid).catch(() => false);
        if (participated) {
          setStage('already_participated');
          return;
        }
        setSubmitError('تعذر حفظ المشاركة. تأكد من استكمال جميع البنود الإلزامية.');
      } else {
        setSubmitError('تعذر إرسال الإجابات حالياً بسبب الشبكة. إجاباتك محفوظة محلياً، اضغط إرسال مجدداً.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminUnlock = () => {
    setAdminGateOpen(false);
    navigate('/admin');
  };

  return (
    <>
      {stage === 'loading' && (
        <div className="min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)]">
          <ProgressHeader onSecretTrigger={() => setAdminGateOpen(true)} />
          <main className="flex-1 flex items-center justify-center px-4">
            <div className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-8 space-y-4">
              <div className="h-8 w-2/3 mx-auto rounded-xl skeleton-shimmer" />
              <div className="h-5 w-1/2 mx-auto rounded-xl skeleton-shimmer" />
              <div className="h-12 w-full rounded-xl skeleton-shimmer mt-4" />
            </div>
          </main>
        </div>
      )}

      {stage === 'welcome' && (
        <WelcomeScreen
          onStart={() => setStage('consent')}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onSecretTrigger={() => setAdminGateOpen(true)}
        />
      )}

      {stage === 'consent' && (
        <ConsentScreen
          onAccept={handleAcceptConsent}
          onBack={() => setStage('welcome')}
          onSecretTrigger={() => setAdminGateOpen(true)}
        />
      )}

      {stage === 'auth' && (
        <AuthScreen
          onGoogleSignIn={handleGoogleSignIn}
          onBack={() => setStage('consent')}
          onSecretTrigger={() => setAdminGateOpen(true)}
          loading={authLoading}
          error={authError}
        />
      )}

      {stage === 'already_participated' && (
        <AlreadyParticipatedScreen
          userName={user?.displayName}
          userPhoto={user?.photoURL}
          onSwitchAccount={handleSwitchAccount}
          onSecretTrigger={() => setAdminGateOpen(true)}
        />
      )}

      {stage === 'survey' && (
        <QuestionScreen
          steps={steps}
          currentIndex={currentIndex}
          direction={direction}
          answers={answers}
          userName={user?.displayName}
          userPhoto={user?.photoURL}
          submitting={submitting}
          submitError={submitError}
          onUpdateAnswer={handleUpdateAnswer}
          onGoToStep={handleGoToStep}
          onSubmit={handleSubmit}
          onSwitchAccount={user ? handleSwitchAccount : undefined}
          onSecretTrigger={() => setAdminGateOpen(true)}
        />
      )}

      {stage === 'thank_you' && (
        <ThankYouScreen onSecretTrigger={() => setAdminGateOpen(true)} />
      )}

      <AdminPasscodeModal
        open={adminGateOpen}
        onClose={() => setAdminGateOpen(false)}
        onSuccess={handleAdminUnlock}
      />

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </>
  );
};
