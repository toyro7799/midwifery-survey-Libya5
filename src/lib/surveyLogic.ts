import { APP_VERSION, CONSENT_VERSION, QUESTIONS } from '../data/questions';
import { ModuleType, QuestionDef, SectionId, SurveyAnswers } from '../types/survey';

// SHA-256 hex digest of admin gate passcode (never stored as plaintext)
export const ADMIN_PASSCODE_SHA256 =
  'd704ab496c95c8210d729f83df5ef0ac6b8a4bcb5295007973663d052ece153a';

export const ADMIN_UID = 'CmBDMKhFWtgsXRNvcZpQLgUXwlj2';
export const ADMIN_EMAIL = 'kasqm8080@gmail.com';

export function getModuleForRole(role?: number): ModuleType {
  // Roles 1 (Midwife), 3 (OB/GYN), 4 (Senior Nurse/Supervisor) -> C1
  // Roles 2 (Faculty/Lecturer), 5 (Policymaker) -> C2
  if (role === 2 || role === 5) {
    return 'C2';
  }
  return 'C1';
}

export function getVisibleQuestions(role?: number): QuestionDef[] {
  const activeModule = getModuleForRole(role);
  return QUESTIONS.filter((q) => {
    if (q.section === 'C' && q.moduleOnly !== activeModule) {
      return false;
    }
    return true;
  });
}

export function isQuestionRequired(question: QuestionDef, role?: number): boolean {
  if (question.requiredForRoles && role !== undefined && question.requiredForRoles.includes(role)) {
    return true;
  }
  return !question.optional;
}

export interface StepItem {
  kind: 'intro' | 'question' | 'review';
  section?: SectionId;
  question?: QuestionDef;
  key: string;
}

export function buildSurveySteps(role?: number): StepItem[] {
  const visible = getVisibleQuestions(role);
  const steps: StepItem[] = [];
  let lastSection: SectionId | null = null;

  for (const q of visible) {
    if (q.section !== lastSection) {
      steps.push({
        kind: 'intro',
        section: q.section,
        key: `intro-${q.section}`,
      });
      lastSection = q.section;
    }
    steps.push({
      kind: 'question',
      section: q.section,
      question: q,
      key: q.id,
    });
  }

  steps.push({
    kind: 'review',
    key: 'review',
  });

  return steps;
}

export function validateQuestionAnswer(
  question: QuestionDef,
  answers: SurveyAnswers
): { valid: boolean; message?: string } {
  const required = isQuestionRequired(question, answers.a1_role);

  if (question.kind === 'single' || question.kind === 'likert') {
    const val = answers[question.id as keyof SurveyAnswers];
    if (typeof val !== 'number' || Number.isNaN(val)) {
      return required
        ? { valid: false, message: 'يرجى اختيار إجابة واحدة للمتابعة.' }
        : { valid: true };
    }
    return { valid: true };
  }

  if (question.kind === 'a8_pair') {
    const code = (answers.a8_participant_code ?? '').trim();
    const inst = (answers.a8_institution_type ?? '').trim();
    if (code.length > 200 || inst.length > 200) {
      return { valid: false, message: 'الحد الأقصى للنص 200 حرف.' };
    }
    return { valid: true };
  }

  if (question.kind === 'barriers_3') {
    const arr = answers.d1_barriers ?? ['', '', ''];
    const nonEmpty = arr.map((s) => s.trim()).filter(Boolean);
    const totalLen = nonEmpty.join(' ').length;
    if (required && (nonEmpty.length === 0 || totalLen < (question.minLength ?? 10))) {
      return {
        valid: false,
        message: 'يرجى كتابة معوق واحد على الأقل بوضوح (10 أحرف فأكثر إجمالاً).',
      };
    }
    if (nonEmpty.some((item) => item.length > 600)) {
      return { valid: false, message: 'يرجى اختصار كل معوق إلى أقل من 600 حرف.' };
    }
    return { valid: true };
  }

  if (question.kind === 'textarea') {
    const text = String(answers[question.id as keyof SurveyAnswers] ?? '').trim();
    const min = question.minLength ?? 10;
    const max = question.maxLength ?? 2000;
    if (required && text.length < min) {
      return {
        valid: false,
        message: `يرجى كتابة إجابة لا تقل عن ${min} أحرف (الحالي: ${text.length}).`,
      };
    }
    if (!required && text.length > 0 && text.length < 3) {
      return { valid: false, message: 'يرجى إكمال الفكرة أو ترك الحقل فارغاً.' };
    }
    if (text.length > max) {
      return { valid: false, message: `الحد الأقصى المسموح به هو ${max} حرف.` };
    }
    return { valid: true };
  }

  return { valid: true };
}

export function validateAllAnswers(answers: SurveyAnswers): {
  valid: boolean;
  firstInvalidId?: string;
  message?: string;
} {
  const visible = getVisibleQuestions(answers.a1_role);
  for (const q of visible) {
    const res = validateQuestionAnswer(q, answers);
    if (!res.valid) {
      return { valid: false, firstInvalidId: q.id, message: res.message };
    }
  }
  return { valid: true };
}

export function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return 'u***@gmail.com';
  const [local, domain] = email.split('@');
  if (local.length <= 1) return `${local}***@${domain}`;
  if (local.length === 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: string | null;
  isAndroid: boolean;
  isIOS: boolean;
}

export function detectInAppBrowser(userAgent: string): InAppBrowserInfo {
  const ua = userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  const rules: Array<[RegExp, string]> = [
    [/WhatsApp/i, 'واتساب'],
    [/FBAN|FBAV|FB_IAB/i, 'فيسبوك'],
    [/Instagram/i, 'إنستغرام'],
    [/BytedanceWebview|musical_ly|TikTok/i, 'تيك توك'],
    [/Twitter/i, 'إكس (تويتر)'],
    [/Snapchat/i, 'سناب شات'],
    [/Line\//i, 'لاين'],
    [/Telegram/i, 'تيليجرام'],
  ];

  for (const [pattern, name] of rules) {
    if (pattern.test(ua)) {
      return { isInApp: true, appName: name, isAndroid, isIOS };
    }
  }

  // Generic Android WebView
  if (isAndroid && /\bwv\b/.test(ua)) {
    return { isInApp: true, appName: 'متصفح مدمج', isAndroid, isIOS };
  }

  return { isInApp: false, appName: null, isAndroid, isIOS };
}

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyAdminPasscode(input: string): Promise<boolean> {
  const hash = await sha256Hex(input.trim());
  return hash === ADMIN_PASSCODE_SHA256;
}

export interface BuildPayloadOptions {
  answers: SurveyAnswers;
  durationMin: number;
  consentAt: unknown; // Timestamp or Date
  submittedAt: unknown; // serverTimestamp() or Date
}

export function buildFirestoreResponsePayload(opts: BuildPayloadOptions): Record<string, unknown> {
  const { answers, durationMin, consentAt, submittedAt } = opts;
  const mod = getModuleForRole(answers.a1_role);

  const payload: Record<string, unknown> = {
    submitted_at: submittedAt,
    consentAt,
    consentVersion: CONSENT_VERSION,
    duration_min: Math.max(0.1, Math.round(durationMin * 10) / 10),
    module: mod,
    appVersion: APP_VERSION,
    a1_role: answers.a1_role,
    a2_gender: answers.a2_gender,
    a2_age: answers.a2_age,
    a3_qualification: answers.a3_qualification,
    a4_experience: answers.a4_experience,
    a5_workplace: answers.a5_workplace,
    a6_region: answers.a6_region,
    a7_wcc_training: answers.a7_wcc_training,
    b1_1: answers.b1_1,
    b1_2: answers.b1_2,
    b1_3: answers.b1_3,
    b1_4: answers.b1_4,
    b1_5: answers.b1_5,
    b2_1: answers.b2_1,
    b2_2: answers.b2_2,
    b2_3: answers.b2_3,
    b2_4: answers.b2_4,
    b3_1: answers.b3_1,
    b3_2: answers.b3_2,
    b3_3: answers.b3_3,
    b3_4: answers.b3_4,
    b3_5: answers.b3_5,
  };

  if (answers.a8_participant_code?.trim()) {
    payload.a8_participant_code = answers.a8_participant_code.trim().slice(0, 2000);
  }
  if (answers.a8_institution_type?.trim()) {
    payload.a8_institution_type = answers.a8_institution_type.trim().slice(0, 2000);
  }

  // Only include the active module's C fields — never write the other module (nor null)
  if (mod === 'C1') {
    payload.c1_1 = answers.c1_1;
    payload.c1_2 = answers.c1_2;
    payload.c1_3 = answers.c1_3;
    payload.c1_4 = answers.c1_4;
    payload.c1_5 = answers.c1_5;
  } else {
    payload.c2_1 = answers.c2_1;
    payload.c2_2 = answers.c2_2;
    payload.c2_3 = answers.c2_3;
    payload.c2_4 = answers.c2_4;
    payload.c2_5 = answers.c2_5;
  }

  const barriers = (answers.d1_barriers ?? [])
    .map((s) => s.trim().slice(0, 600))
    .filter(Boolean)
    .slice(0, 3);
  if (barriers.length > 0) {
    payload.d1_barriers = barriers;
  }

  if (answers.d2_relationship?.trim()) {
    payload.d2_relationship = answers.d2_relationship.trim().slice(0, 2000);
  }
  if (answers.d3_reforms?.trim()) {
    payload.d3_reforms = answers.d3_reforms.trim().slice(0, 2000);
  }
  if (answers.d4_pilot_unit?.trim()) {
    payload.d4_pilot_unit = answers.d4_pilot_unit.trim().slice(0, 2000);
  }

  return payload;
}

export function getSectionProgress(
  steps: StepItem[],
  currentIndex: number
): Record<SectionId, { total: number; current: number; pct: number }> {
  const result: Record<SectionId, { total: number; current: number; pct: number }> = {
    A: { total: 0, current: 0, pct: 0 },
    B: { total: 0, current: 0, pct: 0 },
    C: { total: 0, current: 0, pct: 0 },
    D: { total: 0, current: 0, pct: 0 },
  };

  steps.forEach((step, idx) => {
    if (step.kind === 'question' && step.section) {
      result[step.section].total += 1;
      if (idx < currentIndex) {
        result[step.section].current += 1;
      } else if (idx === currentIndex) {
        result[step.section].current += 0.5;
      }
    }
  });

  (['A', 'B', 'C', 'D'] as SectionId[]).forEach((sec) => {
    const info = result[sec];
    info.pct = info.total > 0 ? Math.min(100, Math.round((info.current / info.total) * 100)) : 0;
  });

  return result;
}
