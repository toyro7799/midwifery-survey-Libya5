import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFirestoreResponsePayload,
  buildSurveySteps,
  detectInAppBrowser,
  getModuleForRole,
  getVisibleQuestions,
  maskEmail,
  validateAllAnswers,
  verifyAdminPasscode,
} from './surveyLogic';
import { generateSampleResponses } from './demoData';
import { SurveyAnswers } from '../types/survey';

test('branching logic routes roles 1,3,4 to C1 and roles 2,5 to C2', () => {
  assert.equal(getModuleForRole(1), 'C1');
  assert.equal(getModuleForRole(3), 'C1');
  assert.equal(getModuleForRole(4), 'C1');
  assert.equal(getModuleForRole(2), 'C2');
  assert.equal(getModuleForRole(5), 'C2');

  const c1Ids = getVisibleQuestions(1).map((q) => q.id);
  assert.ok(c1Ids.includes('c1_1'));
  assert.ok(!c1Ids.includes('c2_1'));

  const c2Ids = getVisibleQuestions(5).map((q) => q.id);
  assert.ok(c2Ids.includes('c2_1'));
  assert.ok(!c2Ids.includes('c1_1'));
});

test('buildSurveySteps includes section intros, visible questions, and review step', () => {
  const steps = buildSurveySteps(1);
  assert.equal(steps[0].kind, 'intro');
  assert.equal(steps[0].section, 'A');
  assert.equal(steps[steps.length - 1].kind, 'review');
  const qCount = steps.filter((s) => s.kind === 'question').length;
  // 9 in A + 14 in B + 5 in C1 + 4 in D = 32
  assert.equal(qCount, 32);
});

test('D4 is required only for role 5 (policymaker) and optional for others', () => {
  const sample = generateSampleResponses(1)[0];
  const baseAnswers: SurveyAnswers = {
    a1_role: 1,
    a2_gender: 1,
    a2_age: 2,
    a3_qualification: 2,
    a4_experience: 3,
    a5_workplace: 1,
    a6_region: 2,
    a7_wcc_training: 1,
    b1_1: sample.b1_1,
    b1_2: sample.b1_2,
    b1_3: sample.b1_3,
    b1_4: sample.b1_4,
    b1_5: sample.b1_5,
    b2_1: sample.b2_1,
    b2_2: sample.b2_2,
    b2_3: sample.b2_3,
    b2_4: sample.b2_4,
    b3_1: sample.b3_1,
    b3_2: sample.b3_2,
    b3_3: sample.b3_3,
    b3_4: sample.b3_4,
    b3_5: sample.b3_5,
    c1_1: 4,
    c1_2: 3,
    c1_3: 4,
    c1_4: 3,
    c1_5: 4,
    d1_barriers: ['نقص الكوادر المؤهلة في أقسام الولادة', '', ''],
    d2_relationship: 'تعاون جيد في بعض الأقسام مع وجود تداخل في المسؤوليات.',
    d3_reforms: 'تفعيل مجلس مستقل للقبالة وتحديث المناهج السريرية.',
    d4_pilot_unit: '',
  };

  assert.equal(validateAllAnswers(baseAnswers).valid, true);

  const policymakerAnswers: SurveyAnswers = {
    ...baseAnswers,
    a1_role: 5,
    c2_1: 3,
    c2_2: 2,
    c2_3: 2,
    c2_4: 3,
    c2_5: 4,
  };
  const invalidPM = validateAllAnswers(policymakerAnswers);
  assert.equal(invalidPM.valid, false);
  assert.equal(invalidPM.firstInvalidId, 'd4_pilot_unit');

  policymakerAnswers.d4_pilot_unit = 'إطلاق وحدة تجريبية في مستشفى عام بقيادة القابلات.';
  assert.equal(validateAllAnswers(policymakerAnswers).valid, true);
});

test('Firestore payload includes only active module C fields and matches allowed keys', () => {
  const answers: SurveyAnswers = {
    a1_role: 2,
    a2_gender: 1,
    a2_age: 3,
    a3_qualification: 3,
    a4_experience: 4,
    a5_workplace: 5,
    a6_region: 1,
    a7_wcc_training: 2,
    b1_1: 4,
    b1_2: 3,
    b1_3: 3,
    b1_4: 4,
    b1_5: 4,
    b2_1: 4,
    b2_2: 3,
    b2_3: 3,
    b2_4: 2,
    b3_1: 2,
    b3_2: 2,
    b3_3: 3,
    b3_4: 2,
    b3_5: 5,
    c1_1: 5, // stale value from switching roles must NOT appear
    c2_1: 3,
    c2_2: 2,
    c2_3: 2,
    c2_4: 4,
    c2_5: 3,
    d1_barriers: ['معوق أول في النظام', 'معوق ثان في التدريب', ''],
    d2_relationship: 'العلاقة تحتاج لتوضيح الصلاحيات والمسؤوليات.',
    d3_reforms: 'تحديث المناهج وإنشاء هيئة تنظيمية مستقلة للقبالة.',
  };

  const payload = buildFirestoreResponsePayload({
    answers,
    durationMin: 12.4,
    consentAt: new Date('2026-11-27T10:00:00Z'),
    submittedAt: new Date('2026-11-27T10:12:24Z'),
  });

  assert.equal(payload.module, 'C2');
  assert.equal('c1_1' in payload, false);
  assert.equal('c2_1' in payload, true);
  assert.deepEqual(payload.d1_barriers, ['معوق أول في النظام', 'معوق ثان في التدريب']);
  assert.equal('email' in payload, false);
});

test('maskEmail, in-app browser detector, and SHA-256 passcode verification', async () => {
  assert.equal(maskEmail('mohammed@gmail.com'), 'm***d@gmail.com');
  assert.equal(maskEmail('ab@gmail.com'), 'a***@gmail.com');

  const wa = detectInAppBrowser('Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 WhatsApp/2.24');
  assert.equal(wa.isInApp, true);
  assert.equal(wa.appName, 'واتساب');
  assert.equal(wa.isAndroid, true);

  const chrome = detectInAppBrowser('Mozilla/5.0 (Linux; Android 13) Chrome/120.0.0.0 Mobile Safari/537.36');
  assert.equal(chrome.isInApp, false);

  assert.equal(await verifyAdminPasscode('aliali'), true);
  assert.equal(await verifyAdminPasscode('wrongpass'), false);
});
