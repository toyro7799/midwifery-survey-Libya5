import { ALL_LIKERT_QUESTIONS, AXIS_LABELS, QUESTIONS } from '../data/questions';
import { QuestionDef, SurveyResponseDoc } from '../types/survey';

export interface KpiSummary {
  total: number;
  c1Count: number;
  c2Count: number;
  avgDurationMin: number;
  completionRatePct: number;
  firstSubmission: Date | null;
  lastSubmission: Date | null;
  todayCount: number;
  sparkline14d: Array<{ date: string; label: string; count: number }>;
}

export interface DistributionBucket {
  value: number;
  label: string;
  count: number;
  pct: number;
}

export interface DemographicDistribution {
  field: string;
  code: string;
  title: string;
  total: number;
  isSmallSample: boolean;
  buckets: DistributionBucket[];
}

export interface LikertItemStat {
  id: string;
  code: string;
  axis: string;
  prompt: string;
  isNegative: boolean;
  n: number;
  mean: number;
  stdDev: number;
  median: number;
  counts: [number, number, number, number, number];
  pcts: [number, number, number, number, number];
  disagreePct: number;
  neutralPct: number;
  agreePct: number;
}

export interface AxisStat {
  key: 'B1' | 'B2' | 'B3' | 'B_ALL' | 'C1' | 'C2';
  title: string;
  n: number;
  mean: number;
  interpretation: string;
  tone: 'high' | 'medium' | 'low';
}

export interface HeatmapRow {
  groupValue: number;
  groupLabel: string;
  count: number;
  isSmallSample: boolean;
  axes: Record<'B1' | 'B2' | 'B3' | 'B_ALL' | 'C1' | 'C2', number | null>;
}

export interface WordFrequencyItem {
  word: string;
  count: number;
}

export interface QualitativeSummary {
  counts: {
    d1: number;
    d2: number;
    d3: number;
    d4: number;
  };
  topWords: WordFrequencyItem[];
}

const NEGATIVE_IDS = new Set(['b1_1', 'b1_5', 'c1_1', 'c1_2', 'c1_3', 'c1_5']);

const ARABIC_STOPWORDS = new Set([
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'مع', 'بين', 'أن', 'ان', 'إن', 'أو', 'او', 'و',
  'التي', 'الذي', 'الذين', 'اللواتي', 'هذا', 'هذه', 'ذلك', 'تلك', 'هؤلاء', 'كما', 'لا', 'لم',
  'لن', 'ما', 'ماذا', 'متى', 'أين', 'كيف', 'هل', 'قد', 'لقد', 'كان', 'كانت', 'يكون', 'تكون',
  'هو', 'هي', 'هم', 'هن', 'نحن', 'أنا', 'أنت', 'أنتم', 'كل', 'بعض', 'غير', 'دون', 'بعد',
  'قبل', 'أثناء', 'خلال', 'حول', 'عند', 'منذ', 'حتى', 'ثم', 'بل', 'لكن', 'ولكن', 'لأن', 'لان',
  'بسبب', 'حيث', 'إذا', 'اذا', 'لو', 'أي', 'اي', 'جداً', 'جدا', 'أكثر', 'اكثر', 'أقل', 'اقل',
  'فقط', 'بشكل', 'على', 'عليه', 'عليها', 'فيها', 'فيه', 'منها', 'منه', 'لها', 'له', 'لهم',
  'بها', 'به', 'عنها', 'عنه', 'إليها', 'إليه', 'والتي', 'والذي', 'وفي', 'ومن', 'وعلى', 'وأن',
  'المرأة', 'القابلات', 'القابلة', 'ليبيا', 'الليبية', 'الولادة', 'الرعاية', 'الصحية', 'الأمومة',
  'مثل', 'بما', 'يتم', 'تتم', 'عدم', 'وجود', 'تقديم', 'العمل', 'بعض', 'توفير', 'الخاصة',
]);

export function interpretMean(mean: number): { label: string; tone: 'high' | 'medium' | 'low' } {
  if (mean >= 4.2) return { label: 'مرتفع جداً', tone: 'high' };
  if (mean >= 3.4) return { label: 'مرتفع', tone: 'high' };
  if (mean >= 2.6) return { label: 'متوسط', tone: 'medium' };
  if (mean >= 1.8) return { label: 'منخفض', tone: 'low' };
  return { label: 'منخفض جداً', tone: 'low' };
}

export function formatLibyaDayKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tripoli',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function computeKpis(responses: SurveyResponseDoc[], now = new Date()): KpiSummary {
  const total = responses.length;
  const c1Count = responses.filter((r) => r.module === 'C1').length;
  const c2Count = responses.filter((r) => r.module === 'C2').length;

  const durations = responses
    .map((r) => r.duration_min)
    .filter((d) => typeof d === 'number' && !Number.isNaN(d) && d > 0);
  const avgDurationMin =
    durations.length > 0
      ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10
      : 0;

  // Completion rate: all required items present
  const completeCount = responses.filter(
    (r) =>
      r.a1_role &&
      r.b1_1 &&
      r.b3_5 &&
      r.d2_relationship &&
      r.d3_reforms &&
      ((r.module === 'C1' && r.c1_1 && r.c1_5) || (r.module === 'C2' && r.c2_1 && r.c2_5))
  ).length;
  const completionRatePct = total > 0 ? Math.round((completeCount / total) * 100) : 0;

  const sortedDates = responses
    .map((r) => r.submitted_at)
    .filter((d): d is Date => d instanceof Date && !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  const firstSubmission = sortedDates.length > 0 ? sortedDates[0] : null;
  const lastSubmission = sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null;

  const todayKey = formatLibyaDayKey(now);
  const dayCounts = new Map<string, number>();
  for (const r of responses) {
    if (r.submitted_at instanceof Date && !Number.isNaN(r.submitted_at.getTime())) {
      const k = formatLibyaDayKey(r.submitted_at);
      dayCounts.set(k, (dayCounts.get(k) ?? 0) + 1);
    }
  }
  const todayCount = dayCounts.get(todayKey) ?? 0;

  const sparkline14d: Array<{ date: string; label: string; count: number }> = [];
  for (let i = 13; i >= 0; i -= 1) {
    const dt = new Date(now.getTime() - i * 86400000);
    const key = formatLibyaDayKey(dt);
    const label = key.slice(5); // MM-DD
    sparkline14d.push({
      date: key,
      label,
      count: dayCounts.get(key) ?? 0,
    });
  }

  return {
    total,
    c1Count,
    c2Count,
    avgDurationMin,
    completionRatePct,
    firstSubmission,
    lastSubmission,
    todayCount,
    sparkline14d,
  };
}

export function computeDemographics(responses: SurveyResponseDoc[]): DemographicDistribution[] {
  const demoQuestions = QUESTIONS.filter(
    (q) => q.section === 'A' && q.kind === 'single' && q.options
  );

  return demoQuestions.map((q) => {
    const counts = new Map<number, number>();
    let total = 0;

    for (const r of responses) {
      const val = r[q.id as keyof SurveyResponseDoc];
      if (typeof val === 'number') {
        counts.set(val, (counts.get(val) ?? 0) + 1);
        total += 1;
      }
    }

    const buckets: DistributionBucket[] = (q.options ?? []).map((opt) => {
      const count = counts.get(opt.value) ?? 0;
      const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
      return {
        value: opt.value,
        label: opt.label,
        count,
        pct,
      };
    });

    return {
      field: q.id,
      code: q.code,
      title: q.prompt,
      total,
      isSmallSample: total > 0 && total < 5,
      buckets,
    };
  });
}

function calcMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 100) / 100;
  }
  return sorted[mid];
}

function calcStdDev(values: number[], mean: number): number {
  if (values.length <= 1) return 0;
  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (values.length - 1);
  return Math.round(Math.sqrt(variance) * 100) / 100;
}

export function computeLikertStats(responses: SurveyResponseDoc[]): LikertItemStat[] {
  return ALL_LIKERT_QUESTIONS.map((q: QuestionDef) => {
    const values: number[] = [];
    const counts: [number, number, number, number, number] = [0, 0, 0, 0, 0];

    for (const r of responses) {
      const raw = r[q.id as keyof SurveyResponseDoc];
      if (typeof raw === 'number' && raw >= 1 && raw <= 5) {
        values.push(raw);
        counts[raw - 1] += 1;
      }
    }

    const n = values.length;
    const mean =
      n > 0 ? Math.round((values.reduce((a, b) => a + b, 0) / n) * 100) / 100 : 0;
    const stdDev = calcStdDev(values, mean);
    const median = calcMedian(values);

    const pcts = counts.map((c) =>
      n > 0 ? Math.round((c / n) * 1000) / 10 : 0
    ) as [number, number, number, number, number];

    const disagreePct = n > 0 ? Math.round(((counts[0] + counts[1]) / n) * 1000) / 10 : 0;
    const neutralPct = n > 0 ? Math.round((counts[2] / n) * 1000) / 10 : 0;
    const agreePct = n > 0 ? Math.round(((counts[3] + counts[4]) / n) * 1000) / 10 : 0;

    return {
      id: q.id,
      code: q.code,
      axis: q.axis ?? 'B1',
      prompt: q.prompt,
      isNegative: Boolean(q.isNegative || NEGATIVE_IDS.has(q.id)),
      n,
      mean,
      stdDev,
      median,
      counts,
      pcts,
      disagreePct,
      neutralPct,
      agreePct,
    };
  });
}

function getScoredValue(
  response: SurveyResponseDoc,
  field: string,
  reverseNegative: boolean
): number | null {
  const val = response[field as keyof SurveyResponseDoc];
  if (typeof val !== 'number' || val < 1 || val > 5) return null;
  if (reverseNegative && NEGATIVE_IDS.has(field)) {
    return 6 - val;
  }
  return val;
}

export function computeAxisMeanForResponses(
  responses: SurveyResponseDoc[],
  fields: string[],
  reverseNegative: boolean
): { n: number; mean: number | null } {
  const personMeans: number[] = [];
  for (const r of responses) {
    const vals: number[] = [];
    for (const f of fields) {
      const scored = getScoredValue(r, f, reverseNegative);
      if (scored !== null) vals.push(scored);
    }
    if (vals.length > 0) {
      personMeans.push(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
  }
  if (personMeans.length === 0) return { n: 0, mean: null };
  const mean =
    Math.round((personMeans.reduce((a, b) => a + b, 0) / personMeans.length) * 100) / 100;
  return { n: personMeans.length, mean };
}

const AXIS_FIELDS: Record<'B1' | 'B2' | 'B3' | 'B_ALL' | 'C1' | 'C2', string[]> = {
  B1: ['b1_1', 'b1_2', 'b1_3', 'b1_4', 'b1_5'],
  B2: ['b2_1', 'b2_2', 'b2_3', 'b2_4'],
  B3: ['b3_1', 'b3_2', 'b3_3', 'b3_4', 'b3_5'],
  B_ALL: [
    'b1_1', 'b1_2', 'b1_3', 'b1_4', 'b1_5',
    'b2_1', 'b2_2', 'b2_3', 'b2_4',
    'b3_1', 'b3_2', 'b3_3', 'b3_4', 'b3_5',
  ],
  C1: ['c1_1', 'c1_2', 'c1_3', 'c1_4', 'c1_5'],
  C2: ['c2_1', 'c2_2', 'c2_3', 'c2_4', 'c2_5'],
};

const AXIS_TITLES: Record<'B1' | 'B2' | 'B3' | 'B_ALL' | 'C1' | 'C2', string> = {
  B1: AXIS_LABELS.B1,
  B2: AXIS_LABELS.B2,
  B3: AXIS_LABELS.B3,
  B_ALL: 'المتوسط العام للقسم الثاني (B)',
  C1: AXIS_LABELS.C1,
  C2: AXIS_LABELS.C2,
};

export function computeAxisStats(
  responses: SurveyResponseDoc[],
  reverseNegative = true
): AxisStat[] {
  const keys: Array<'B1' | 'B2' | 'B3' | 'B_ALL' | 'C1' | 'C2'> = [
    'B1',
    'B2',
    'B3',
    'B_ALL',
    'C1',
    'C2',
  ];

  return keys.map((key) => {
    const subset =
      key === 'C1'
        ? responses.filter((r) => r.module === 'C1')
        : key === 'C2'
          ? responses.filter((r) => r.module === 'C2')
          : responses;
    const { n, mean } = computeAxisMeanForResponses(subset, AXIS_FIELDS[key], reverseNegative);
    const numericMean = mean ?? 0;
    const interp = mean !== null ? interpretMean(numericMean) : { label: '—', tone: 'medium' as const };
    return {
      key,
      title: AXIS_TITLES[key],
      n,
      mean: numericMean,
      interpretation: interp.label,
      tone: interp.tone,
    };
  });
}

export function computeGroupComparisonHeatmap(
  responses: SurveyResponseDoc[],
  groupField: 'a1_role' | 'a6_region' | 'a7_wcc_training' | 'a4_experience' | 'a5_workplace',
  reverseNegative = true
): HeatmapRow[] {
  const q = QUESTIONS.find((item) => item.id === groupField);
  if (!q?.options) return [];

  return q.options.map((opt) => {
    const subset = responses.filter((r) => r[groupField] === opt.value);
    const axes: Record<'B1' | 'B2' | 'B3' | 'B_ALL' | 'C1' | 'C2', number | null> = {
      B1: computeAxisMeanForResponses(subset, AXIS_FIELDS.B1, reverseNegative).mean,
      B2: computeAxisMeanForResponses(subset, AXIS_FIELDS.B2, reverseNegative).mean,
      B3: computeAxisMeanForResponses(subset, AXIS_FIELDS.B3, reverseNegative).mean,
      B_ALL: computeAxisMeanForResponses(subset, AXIS_FIELDS.B_ALL, reverseNegative).mean,
      C1: computeAxisMeanForResponses(
        subset.filter((r) => r.module === 'C1'),
        AXIS_FIELDS.C1,
        reverseNegative
      ).mean,
      C2: computeAxisMeanForResponses(
        subset.filter((r) => r.module === 'C2'),
        AXIS_FIELDS.C2,
        reverseNegative
      ).mean,
    };

    return {
      groupValue: opt.value,
      groupLabel: opt.label,
      count: subset.length,
      isSmallSample: subset.length > 0 && subset.length < 5,
      axes,
    };
  });
}

function normalizeArabicToken(token: string): string {
  return token
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip tashkeel
    .replace(/[^\u0600-\u06FFa-zA-Z0-9]/g, '')
    .trim();
}

export function computeQualitativeSummary(responses: SurveyResponseDoc[]): QualitativeSummary {
  let d1 = 0;
  let d2 = 0;
  let d3 = 0;
  let d4 = 0;

  const freq = new Map<string, number>();

  const collectText = (text?: string) => {
    if (!text) return;
    const rawTokens = text.split(/\s+/);
    for (const raw of rawTokens) {
      const clean = normalizeArabicToken(raw);
      if (clean.length < 3) continue;
      if (ARABIC_STOPWORDS.has(clean)) continue;
      freq.set(clean, (freq.get(clean) ?? 0) + 1);
    }
  };

  for (const r of responses) {
    if (Array.isArray(r.d1_barriers) && r.d1_barriers.some((b) => b.trim().length > 0)) {
      d1 += 1;
      r.d1_barriers.forEach((b) => collectText(b));
    }
    if (r.d2_relationship?.trim()) {
      d2 += 1;
      collectText(r.d2_relationship);
    }
    if (r.d3_reforms?.trim()) {
      d3 += 1;
      collectText(r.d3_reforms);
    }
    if (r.d4_pilot_unit?.trim()) {
      d4 += 1;
      collectText(r.d4_pilot_unit);
    }
  }

  const topWords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([word, count]) => ({ word, count }));

  return {
    counts: { d1, d2, d3, d4 },
    topWords,
  };
}
