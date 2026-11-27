import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAxisStats,
  computeDemographics,
  computeGroupComparisonHeatmap,
  computeKpis,
  computeLikertStats,
  computeQualitativeSummary,
  interpretMean,
} from './statistics';
import { generateSampleResponses } from './demoData';

test('computeKpis calculates totals, modules, and 14-day sparkline', () => {
  const sample = generateSampleResponses(20);
  const kpi = computeKpis(sample, new Date('2026-11-27T12:00:00Z'));

  assert.equal(kpi.total, 20);
  assert.equal(kpi.c1Count + kpi.c2Count, 20);
  assert.ok(kpi.avgDurationMin > 0);
  assert.equal(kpi.sparkline14d.length, 14);
  assert.ok(kpi.firstSubmission instanceof Date);
  assert.ok(kpi.lastSubmission instanceof Date);
});

test('reverse scoring flips negative items B1.1, B1.5, C1.1, C1.2, C1.3, C1.5 (6 - score)', () => {
  const sample = generateSampleResponses(4);
  const reversed = computeAxisStats(sample, true);
  const raw = computeAxisStats(sample, false);

  const b1Rev = reversed.find((a) => a.key === 'B1')!;
  const b1Raw = raw.find((a) => a.key === 'B1')!;
  // Because b1_1 and b1_5 are 4 or 5 in sample data, reversing lowers B1 mean
  assert.ok(b1Rev.mean < b1Raw.mean);

  const b2Rev = reversed.find((a) => a.key === 'B2')!;
  const b2Raw = raw.find((a) => a.key === 'B2')!;
  // B2 has no negative items so both must be identical
  assert.equal(b2Rev.mean, b2Raw.mean);
});

test('computeLikertStats returns all 24 statements with 100% stacked distribution', () => {
  const sample = generateSampleResponses(20);
  const stats = computeLikertStats(sample);
  assert.equal(stats.length, 24);

  for (const item of stats) {
    const sum = item.disagreePct + item.neutralPct + item.agreePct;
    assert.ok(Math.abs(sum - 100) < 0.5);
  }
});

test('small sample flag (< 5) triggers in demographics and heatmap', () => {
  const sample = generateSampleResponses(3);
  const demos = computeDemographics(sample);
  assert.equal(demos[0].isSmallSample, true);

  const heatmap = computeGroupComparisonHeatmap(sample, 'a6_region', true);
  assert.ok(heatmap.some((row) => row.count > 0 && row.isSmallSample));
});

test('qualitative summary counts D1-D4 and extracts non-stopword Arabic tokens', () => {
  const sample = generateSampleResponses(10);
  const qual = computeQualitativeSummary(sample);
  assert.equal(qual.counts.d1, 10);
  assert.equal(qual.counts.d2, 10);
  assert.equal(qual.counts.d3, 10);
  assert.ok(qual.topWords.length > 0);
  assert.ok(!qual.topWords.some((w) => w.word === 'في' || w.word === 'من'));
});

test('interpretMean maps thresholds accurately', () => {
  assert.equal(interpretMean(4.3).label, 'مرتفع جداً');
  assert.equal(interpretMean(3.5).label, 'مرتفع');
  assert.equal(interpretMean(2.8).label, 'متوسط');
  assert.equal(interpretMean(2.0).label, 'منخفض');
  assert.equal(interpretMean(1.4).label, 'منخفض جداً');
});
