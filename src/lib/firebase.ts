import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { SurveyAnswers, SurveyResponseDoc } from '../types/survey';
import { buildFirestoreResponsePayload, maskEmail } from './surveyLogic';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBW50NGGO4rYoJ6Jtm_kFcJWpLQ6t1xOUU',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'libya-midwifery-survey.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'libya-midwifery-survey',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'libya-midwifery-survey.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '507125390447',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:507125390447:web:d15cc44e14cc5ba79a819a',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Optional Firebase App Check when site key is configured
const recaptchaKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
if (typeof window !== 'undefined' && recaptchaKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Ignore duplicate init in dev
  }
}

setPersistence(auth, browserLocalPersistence).catch(() => {});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-web-storage'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function checkRedirectSignIn(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch {
    return null;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function checkAlreadyParticipated(uid: string): Promise<boolean> {
  const ref = doc(db, 'participants', uid);
  const snap = await getDoc(ref);
  return snap.exists();
}

export async function submitSurveyResponse(params: {
  user: User;
  answers: SurveyAnswers;
  consentAt: Date;
  durationMin: number;
}): Promise<void> {
  const { user, answers, consentAt, durationMin } = params;
  if (!user.emailVerified) {
    throw new Error('UNVERIFIED_EMAIL');
  }

  const batch = writeBatch(db);
  const participantRef = doc(db, 'participants', user.uid);
  const responseRef = doc(db, 'responses', user.uid);

  // Write both atomically so rules' existsAfter(/participants/{uid}) succeeds
  batch.set(participantRef, {
    emailMasked: maskEmail(user.email),
    provider: 'google',
    createdAt: serverTimestamp(),
  });

  const responsePayload = buildFirestoreResponsePayload({
    answers,
    durationMin,
    consentAt: Timestamp.fromDate(consentAt),
    submittedAt: serverTimestamp(),
  });

  batch.set(responseRef, responsePayload);
  await batch.commit();
}

function toDateValue(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') return new Date(val);
  return new Date();
}

export function subscribeAdminData(
  onData: (responses: SurveyResponseDoc[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const participantsMap = new Map<string, string>();
  let rawDocs: Array<{ uid: string; data: Record<string, unknown> }> = [];

  const emitCombined = () => {
    const combined: SurveyResponseDoc[] = rawDocs.map((item, idx) => {
      const d = item.data;
      return {
        uid: item.uid,
        seq: idx + 1,
        submitted_at: toDateValue(d.submitted_at),
        consentAt: toDateValue(d.consentAt),
        consentVersion: String(d.consentVersion ?? 'v1.0-2026'),
        duration_min: Number(d.duration_min ?? 0),
        module: d.module === 'C2' ? 'C2' : 'C1',
        appVersion: String(d.appVersion ?? '1.0.0'),
        a1_role: Number(d.a1_role),
        a2_gender: Number(d.a2_gender),
        a2_age: Number(d.a2_age),
        a3_qualification: Number(d.a3_qualification),
        a4_experience: Number(d.a4_experience),
        a5_workplace: Number(d.a5_workplace),
        a6_region: Number(d.a6_region),
        a7_wcc_training: Number(d.a7_wcc_training),
        a8_participant_code: d.a8_participant_code ? String(d.a8_participant_code) : undefined,
        a8_institution_type: d.a8_institution_type ? String(d.a8_institution_type) : undefined,
        b1_1: Number(d.b1_1),
        b1_2: Number(d.b1_2),
        b1_3: Number(d.b1_3),
        b1_4: Number(d.b1_4),
        b1_5: Number(d.b1_5),
        b2_1: Number(d.b2_1),
        b2_2: Number(d.b2_2),
        b2_3: Number(d.b2_3),
        b2_4: Number(d.b2_4),
        b3_1: Number(d.b3_1),
        b3_2: Number(d.b3_2),
        b3_3: Number(d.b3_3),
        b3_4: Number(d.b3_4),
        b3_5: Number(d.b3_5),
        c1_1: typeof d.c1_1 === 'number' ? d.c1_1 : undefined,
        c1_2: typeof d.c1_2 === 'number' ? d.c1_2 : undefined,
        c1_3: typeof d.c1_3 === 'number' ? d.c1_3 : undefined,
        c1_4: typeof d.c1_4 === 'number' ? d.c1_4 : undefined,
        c1_5: typeof d.c1_5 === 'number' ? d.c1_5 : undefined,
        c2_1: typeof d.c2_1 === 'number' ? d.c2_1 : undefined,
        c2_2: typeof d.c2_2 === 'number' ? d.c2_2 : undefined,
        c2_3: typeof d.c2_3 === 'number' ? d.c2_3 : undefined,
        c2_4: typeof d.c2_4 === 'number' ? d.c2_4 : undefined,
        c2_5: typeof d.c2_5 === 'number' ? d.c2_5 : undefined,
        d1_barriers: Array.isArray(d.d1_barriers) ? d.d1_barriers.map(String) : undefined,
        d2_relationship: d.d2_relationship ? String(d.d2_relationship) : undefined,
        d3_reforms: d.d3_reforms ? String(d.d3_reforms) : undefined,
        d4_pilot_unit: d.d4_pilot_unit ? String(d.d4_pilot_unit) : undefined,
        emailMasked: participantsMap.get(item.uid),
      };
    });
    onData(combined);
  };

  const responsesQuery = query(collection(db, 'responses'), orderBy('submitted_at', 'asc'));
  const unsubResponses = onSnapshot(
    responsesQuery,
    (snapshot) => {
      rawDocs = snapshot.docs.map((d) => ({ uid: d.id, data: d.data() }));
      emitCombined();
    },
    (error) => onError(error)
  );

  const unsubParticipants = onSnapshot(
    collection(db, 'participants'),
    (snapshot) => {
      participantsMap.clear();
      snapshot.docs.forEach((d) => {
        const em = d.data().emailMasked;
        if (typeof em === 'string') participantsMap.set(d.id, em);
      });
      emitCombined();
    },
    () => {
      // Ignore secondary listener error if main listener handles auth state
    }
  );

  return () => {
    unsubResponses();
    unsubParticipants();
  };
}
