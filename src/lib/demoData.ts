import { SurveyResponseDoc } from '../types/survey';

export function generateSampleResponses(count = 20): SurveyResponseDoc[] {
  const baseTime = new Date('2026-11-15T09:00:00Z').getTime();
  const roles = [1, 1, 1, 3, 4, 2, 5, 1, 3, 2, 1, 4, 1, 5, 3, 1, 2, 1, 4, 5];

  const barriersPool = [
    ['نقص الكوادر المؤهلة في أقسام الولادة', 'تداخل الصلاحيات مع الأطباء', 'غياب الخصوصية في غرف المخاض'],
    ['ضعف البروتوكولات المعتمدة للولادة الطبيعية', 'ضغط العمل المرتفع', 'عدم السماح بمرافق أثناء الولادة'],
    ['غياب هيئة تنظيمية مستقلة للقبالة', 'محدودية التدريب المستمر', 'اعتماد الطب الدفاعي'],
  ];

  const relPool = [
    'توجد روح تعاون في الحالات المستقرة لكن تظهر توترات عند اتخاذ القرار السريري.',
    'التوزيع الحالي يميل لهيمنة القرار الطبي ويحد من استقلالية القابلة في الولادات الطبيعية.',
    'هناك احترام متبادل في بعض المستشفيات التعليمية لكنه يفتقر إلى إطار قانوني واضح.',
  ];

  const reformsPool = [
    'إنشاء مجلس مستقل للقبالة، وتحديث مناهج البكالوريوس لتشمل الرعاية المتمركزة حول المرأة.',
    'إقرار نطاق ممارسة قانوني واضح وبرامج تدريب سريري مستمر داخل المستشفيات.',
    'تطوير مسارات القيادة والترخيص المهني وتخصيص حوافز لاستبقاء القابلات.',
  ];

  const pilotPool = [
    'تحديد مستشفى مرجعي، تدريب فريق قابلات متكامل، واعتماد بروتوكول إحالة واضح.',
    'البدء بوحدة تجريبية في مركز رعاية أولية مع مؤشرات جودة واضحة ومتابعة دورية.',
  ];

  return Array.from({ length: count }, (_, idx) => {
    const role = roles[idx % roles.length];
    const mod = role === 2 || role === 5 ? 'C2' : 'C1';
    const submitted = new Date(baseTime + idx * 14 * 3600 * 1000);
    const consent = new Date(submitted.getTime() - 13 * 60 * 1000);

    const base: SurveyResponseDoc = {
      uid: `sample-user-${String(idx + 1).padStart(2, '0')}`,
      seq: idx + 1,
      submitted_at: submitted,
      consentAt: consent,
      consentVersion: 'v1.0-2026',
      duration_min: 11 + (idx % 6),
      module: mod,
      appVersion: '1.0.0',
      emailMasked: `p***${idx + 1}@gmail.com`,
      a1_role: role,
      a2_gender: role === 3 && idx % 2 === 0 ? 2 : 1,
      a2_age: (idx % 4) + 1,
      a3_qualification: (idx % 4) + 1,
      a4_experience: (idx % 5) + 1,
      a5_workplace: role === 2 ? 5 : role === 5 ? 6 : (idx % 4) + 1,
      a6_region: (idx % 4) + 1,
      a7_wcc_training: (idx % 4) + 1,
      a8_participant_code: idx % 3 === 0 ? `LY-${100 + idx}` : undefined,
      a8_institution_type: idx % 3 === 0 ? 'مستشفى عام' : undefined,
      b1_1: 4 + (idx % 2),
      b1_2: 2 + (idx % 3),
      b1_3: 2 + ((idx + 1) % 3),
      b1_4: 3 + (idx % 3),
      b1_5: 4 + (idx % 2),
      b2_1: 3 + (idx % 3),
      b2_2: 2 + (idx % 3),
      b2_3: 3 + ((idx + 1) % 2),
      b2_4: 2 + (idx % 3),
      b3_1: 2 + (idx % 2),
      b3_2: 2 + (idx % 3),
      b3_3: 3 + (idx % 2),
      b3_4: 1 + (idx % 3),
      b3_5: 4 + (idx % 2),
      d1_barriers: barriersPool[idx % barriersPool.length],
      d2_relationship: relPool[idx % relPool.length],
      d3_reforms: reformsPool[idx % reformsPool.length],
      d4_pilot_unit: role === 5 || idx % 4 === 0 ? pilotPool[idx % pilotPool.length] : undefined,
    };

    if (mod === 'C1') {
      base.c1_1 = 4 + (idx % 2);
      base.c1_2 = 3 + (idx % 3);
      base.c1_3 = 4 + (idx % 2);
      base.c1_4 = 3 + (idx % 2);
      base.c1_5 = 4 + (idx % 2);
    } else {
      base.c2_1 = 2 + (idx % 3);
      base.c2_2 = 2 + (idx % 2);
      base.c2_3 = 2 + ((idx + 1) % 3);
      base.c2_4 = 3 + (idx % 2);
      base.c2_5 = 3 + (idx % 3);
    }

    return base;
  });
}
