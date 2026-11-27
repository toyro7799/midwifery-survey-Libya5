import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Download, X } from 'lucide-react';
import {
  AXIS_LABELS,
  getOptionLabel,
  QUESTIONS,
} from '../../data/questions';
import {
  formatLibyaTimestamp,
  sanitizeResponseForJson,
  triggerBlobDownload,
} from '../../lib/excelExport';
import { SurveyResponseDoc } from '../../types/survey';

interface ResponseDetailDrawerProps {
  response: SurveyResponseDoc | null;
  onClose: () => void;
}

type DetailTab = 'A' | 'B' | 'C' | 'D' | 'JSON';

export const ResponseDetailDrawer: React.FC<ResponseDetailDrawerProps> = ({
  response,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('A');
  const [copied, setCopied] = useState(false);

  const jsonString = useMemo(() => {
    if (!response) return '';
    return JSON.stringify(sanitizeResponseForJson(response, response.seq), null, 2);
  }, [response]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadJson = () => {
    if (!response) return;
    const seqStr = String(response.seq ?? 1).padStart(4, '0');
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(blob, `response_${seqStr}.json`);
  };

  const scoreColor = (val?: number) => {
    if (!val) return 'bg-[var(--border-hairline)]';
    if (val >= 4) return 'bg-[#2A9D8F]';
    if (val === 3) return 'bg-[#E9C46A]';
    return 'bg-[#D0665B]';
  };

  const demoRows = response
    ? [
        { label: 'الدور الوظيفي (A1)', value: getOptionLabel('a1_role', response.a1_role) },
        { label: 'الجنس (A2.1)', value: getOptionLabel('a2_gender', response.a2_gender) },
        { label: 'الفئة العمرية (A2.2)', value: getOptionLabel('a2_age', response.a2_age) },
        { label: 'المؤهل العلمي (A3)', value: getOptionLabel('a3_qualification', response.a3_qualification) },
        { label: 'سنوات الخبرة (A4)', value: getOptionLabel('a4_experience', response.a4_experience) },
        { label: 'بيئة العمل (A5)', value: getOptionLabel('a5_workplace', response.a5_workplace) },
        { label: 'النطاق الجغرافي (A6)', value: getOptionLabel('a6_region', response.a6_region) },
        { label: 'التدريب السابق (A7)', value: getOptionLabel('a7_wcc_training', response.a7_wcc_training) },
        { label: 'رمز المشارك (A8)', value: response.a8_participant_code || '—' },
        { label: 'نوع المؤسسة (A8)', value: response.a8_institution_type || '—' },
      ]
    : [];

  return (
    <AnimatePresence>
      {response && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="تفاصيل المشاركة"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="relative z-10 w-full sm:max-w-xl h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="p-5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-[var(--accent-dark)] tabular-nums">
                    #{String(response.seq ?? 1).padStart(4, '0')}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">·</span>
                  <span className="text-xs font-medium text-[var(--accent-primary)]">
                    الوحدة {response.module}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-1 flex flex-wrap gap-2 tabular-nums">
                  <span>{formatLibyaTimestamp(response.submitted_at)}</span>
                  <span>·</span>
                  <span>{response.duration_min} دقيقة</span>
                  {response.emailMasked && (
                    <>
                      <span>·</span>
                      <span dir="ltr">{response.emailMasked}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  title="تنزيل JSON"
                  aria-label="تنزيل هذا الرد بصيغة JSON"
                  className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق اللوحة"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="px-4 pt-3 border-b border-[var(--border-hairline)] flex items-center gap-1 overflow-x-auto">
              {(
                [
                  ['A', 'القسم الأول (A)'],
                  ['B', 'القسم الثاني (B)'],
                  ['C', 'القسم الثالث (C)'],
                  ['D', 'القسم الرابع (D)'],
                  ['JSON', 'JSON'],
                ] as Array<[DetailTab, string]>
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tabKey
                      ? 'border-[var(--accent-primary)] text-[var(--accent-dark)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {activeTab === 'A' && (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {demoRows.map((row) => (
                    <div key={row.label} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                      <span className="text-xs text-[var(--text-secondary)]">{row.label}</span>
                      <span className="text-sm font-medium text-[var(--text-primary)] sm:text-left">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'B' && (
                <div className="space-y-6">
                  {(['B1', 'B2', 'B3'] as const).map((axis) => {
                    const items = QUESTIONS.filter((q) => q.axis === axis);
                    return (
                      <div key={axis} className="space-y-3">
                        <h3 className="text-xs font-semibold text-[var(--accent-dark)]">
                          {AXIS_LABELS[axis]}
                        </h3>
                        <div className="space-y-2.5">
                          {items.map((q) => {
                            const val = response[q.id as keyof SurveyResponseDoc] as number | undefined;
                            return (
                              <div
                                key={q.id}
                                className="p-3.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <span className="text-xs font-medium text-[var(--text-primary)] leading-relaxed">
                                    <strong className="text-[var(--accent-dark)] ml-1.5">
                                      {q.code}
                                    </strong>
                                    {q.prompt}
                                  </span>
                                  <span className="text-sm font-bold tabular-nums text-[var(--accent-dark)] shrink-0">
                                    {val ?? '—'} / 5
                                  </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${scoreColor(val)}`}
                                    style={{ width: `${((val ?? 0) / 5) * 100}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'C' && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--accent-dark)]">
                    {AXIS_LABELS[response.module]}
                  </h3>
                  {QUESTIONS.filter((q) => q.moduleOnly === response.module).map((q) => {
                    const val = response[q.id as keyof SurveyResponseDoc] as number | undefined;
                    return (
                      <div
                        key={q.id}
                        className="p-3.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-xs font-medium text-[var(--text-primary)] leading-relaxed">
                            <strong className="text-[var(--accent-dark)] ml-1.5">
                              {q.code}
                            </strong>
                            {q.prompt}
                          </span>
                          <span className="text-sm font-bold tabular-nums text-[var(--accent-dark)] shrink-0">
                            {val ?? '—'} / 5
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${scoreColor(val)}`}
                            style={{ width: `${((val ?? 0) / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'D' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 space-y-2">
                    <div className="text-xs font-semibold text-[var(--accent-dark)]">
                      D1. أبرز المعوقات
                    </div>
                    {response.d1_barriers && response.d1_barriers.length > 0 ? (
                      <ol className="list-decimal list-inside space-y-1.5 text-sm text-[var(--text-primary)] leading-relaxed">
                        {response.d1_barriers.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-[var(--text-secondary)]">لم تُذكر معوقات.</p>
                    )}
                  </div>

                  {[
                    ['D2. العلاقة وتوزيع المسؤوليات', response.d2_relationship],
                    ['D3. الإصلاحات الأكثر إلحاحاً', response.d3_reforms],
                    ['D4. خطوات إطلاق وحدة تجريبية', response.d4_pilot_unit],
                  ].map(([title, content]) => (
                    <div
                      key={String(title)}
                      className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-[var(--accent-dark)]">
                        {title}
                      </div>
                      <p className="text-sm leading-7 text-[var(--text-primary)] whitespace-pre-wrap">
                        {content || '—'}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'JSON' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">
                      مستند Firestore الخام
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="min-h-[36px] px-3 rounded-xl bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-tint)]"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono leading-relaxed text-[var(--text-primary)] overflow-x-auto"
                  >
                    {jsonString}
                  </pre>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
