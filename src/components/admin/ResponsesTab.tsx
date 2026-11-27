import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Search,
} from 'lucide-react';
import { getOptionLabel, QUESTIONS } from '../../data/questions';
import {
  formatLibyaTimestamp,
  sanitizeResponseForJson,
  triggerBlobDownload,
} from '../../lib/excelExport';
import { SurveyResponseDoc } from '../../types/survey';
import { ResponseDetailDrawer } from './ResponseDetailDrawer';

interface ResponsesTabProps {
  responses: SurveyResponseDoc[];
  loading: boolean;
}

const PAGE_SIZE = 15;

export const ResponsesTab: React.FC<ResponsesTabProps> = ({
  responses,
  loading,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'duration'>('newest');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SurveyResponseDoc | null>(null);

  const roles = QUESTIONS.find((q) => q.id === 'a1_role')?.options ?? [];
  const regions = QUESTIONS.find((q) => q.id === 'a6_region')?.options ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = responses.filter((r) => {
      if (roleFilter !== 'all' && r.a1_role !== Number(roleFilter)) return false;
      if (regionFilter !== 'all' && r.a6_region !== Number(regionFilter)) return false;
      if (moduleFilter !== 'all' && r.module !== moduleFilter) return false;
      if (dateFrom) {
        const fromMs = new Date(`${dateFrom}T00:00:00`).getTime();
        if (r.submitted_at.getTime() < fromMs) return false;
      }
      if (dateTo) {
        const toMs = new Date(`${dateTo}T23:59:59`).getTime();
        if (r.submitted_at.getTime() > toMs) return false;
      }
      if (q) {
        const hay = [
          String(r.seq ?? ''),
          r.emailMasked ?? '',
          r.a8_participant_code ?? '',
          r.a8_institution_type ?? '',
          r.d2_relationship ?? '',
          r.d3_reforms ?? '',
          ...(r.d1_barriers ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'oldest') {
        return a.submitted_at.getTime() - b.submitted_at.getTime();
      }
      if (sortOrder === 'duration') {
        return b.duration_min - a.duration_min;
      }
      return b.submitted_at.getTime() - a.submitted_at.getTime();
    });
  }, [responses, search, roleFilter, regionFilter, moduleFilter, dateFrom, dateTo, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleExportFilteredJson = () => {
    const payload = filtered.map((r) => sanitizeResponseForJson(r, r.seq));
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, `responses_filtered_${filtered.length}.json`);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="بحث برقم المشاركة، البريد المموّه، الرمز، أو النص..."
              className="w-full min-h-[44px] pr-10 pl-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="تصفية حسب الدور"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            >
              <option value="all">كل الأدوار</option>
              {roles.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label.split('(')[0].trim()}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب المنطقة"
              value={regionFilter}
              onChange={(e) => {
                setRegionFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            >
              <option value="all">كل المناطق</option>
              {regions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label.split('(')[0].trim()}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب الوحدة"
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            >
              <option value="all">C1 و C2</option>
              <option value="C1">الوحدة C1</option>
              <option value="C2">الوحدة C2</option>
            </select>

            <select
              aria-label="ترتيب الردود"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'duration')}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            >
              <option value="newest">الأحدث أولاً</option>
              <option value="oldest">الأقدم أولاً</option>
              <option value="duration">الأطول مدة</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span>من:</span>
            <input
              type="date"
              aria-label="من تاريخ"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            />
            <span>إلى:</span>
            <input
              type="date"
              aria-label="إلى تاريخ"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              النتائج: {filtered.length} من {responses.length}
            </span>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportFilteredJson}
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-tint)] text-xs font-medium text-[var(--accent-dark)] inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير المفلتر JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-5 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 rounded-xl skeleton-shimmer" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && filtered.length === 0 && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center mx-auto">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            لا توجد ردود بعد
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            ستظهر المشاركات هنا لحظياً فور إرسالها، أو جرّب تعديل معايير التصفية.
          </p>
        </div>
      )}

      {/* Desktop Table */}
      {!loading && paged.length > 0 && (
        <>
          <div className="hidden md:block bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] overflow-hidden">
            <table className="w-full text-right text-sm">
              <thead className="bg-[var(--bg-subtle)]/70 text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">رقم</th>
                  <th className="py-3.5 px-4 font-medium">الدور</th>
                  <th className="py-3.5 px-4 font-medium">المنطقة</th>
                  <th className="py-3.5 px-4 font-medium">الوحدة</th>
                  <th className="py-3.5 px-4 font-medium">التاريخ والوقت</th>
                  <th className="py-3.5 px-4 font-medium">المدة</th>
                  <th className="py-3.5 px-4 font-medium">الحساب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {paged.map((r) => (
                  <tr
                    key={r.uid}
                    onClick={() => setSelected(r)}
                    className="hover:bg-[var(--bg-tint)]/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-[var(--accent-dark)] tabular-nums">
                      #{String(r.seq ?? 1).padStart(4, '0')}
                    </td>
                    <td className="py-3.5 px-4 text-[var(--text-primary)] max-w-[220px] truncate">
                      {getOptionLabel('a1_role', r.a1_role).split('(')[0].trim()}
                    </td>
                    <td className="py-3.5 px-4 text-[var(--text-secondary)] max-w-[170px] truncate">
                      {getOptionLabel('a6_region', r.a6_region).split('(')[0].trim()}
                    </td>
                    <td className="py-3.5 px-4 text-[var(--accent-primary)] font-medium tabular-nums">
                      {r.module}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatLibyaTimestamp(r.submitted_at)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)] tabular-nums">
                      {r.duration_min} د · مكتمل
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)]" dir="ltr">
                      {r.emailMasked ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {paged.map((r) => (
              <button
                key={r.uid}
                type="button"
                onClick={() => setSelected(r)}
                className="w-full text-right bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-4 space-y-2 hover:border-[var(--accent-primary)] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--accent-dark)] tabular-nums">
                    #{String(r.seq ?? 1).padStart(4, '0')}
                  </span>
                  <span className="text-xs text-[var(--accent-primary)] font-medium tabular-nums">
                    {r.module} · مكتمل
                  </span>
                </div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  {getOptionLabel('a1_role', r.a1_role).split('(')[0].trim()}
                </div>
                <div className="text-xs text-[var(--text-secondary)] flex flex-wrap gap-2 tabular-nums">
                  <span>{getOptionLabel('a6_region', r.a6_region).split('(')[0].trim()}</span>
                  <span>·</span>
                  <span>{formatLibyaTimestamp(r.submitted_at)}</span>
                  <span>·</span>
                  <span>{r.duration_min} د</span>
                </div>
              </button>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابق</span>
              </button>
              <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                صفحة {currentPage} من {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1 disabled:opacity-40"
              >
                <span>التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}

      <ResponseDetailDrawer
        response={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
};
