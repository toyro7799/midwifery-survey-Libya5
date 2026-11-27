import React, { useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  Download,
  HelpCircle,
  Image as ImageIcon,
  Plus,
  X,
} from 'lucide-react';
import { QUESTIONS } from '../../data/questions';
import {
  exportResponsesToExcelTemplate,
  formatLibyaTimestamp,
  triggerBlobDownload,
} from '../../lib/excelExport';
import {
  computeAxisStats,
  computeDemographics,
  computeGroupComparisonHeatmap,
  computeKpis,
  computeLikertStats,
  computeQualitativeSummary,
} from '../../lib/statistics';
import { SurveyResponseDoc } from '../../types/survey';

interface StatisticsTabProps {
  responses: SurveyResponseDoc[];
  loading: boolean;
}

const CHART_COLORS = ['#0F4C5C', '#2A9D8F', '#5FBFA9', '#E9C46A', '#D0665B', '#6B7785'];
const THEMES_STORAGE_KEY = 'lms_admin_qual_themes';

export const StatisticsTab: React.FC<StatisticsTabProps> = ({
  responses,
  loading,
}) => {
  const [roleFilter, setRoleFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reverseNegative, setReverseNegative] = useState(true);
  const [showReverseHint, setShowReverseHint] = useState(false);
  const [groupBy, setGroupBy] = useState<
    'a1_role' | 'a6_region' | 'a7_wcc_training' | 'a4_experience' | 'a5_workplace'
  >('a1_role');
  const [themes, setThemes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(THEMES_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : ['نقص الكوادر', 'الحاجة لمجلس مستقل', 'تداخل الصلاحيات'];
    } catch {
      return ['نقص الكوادر', 'الحاجة لمجلس مستقل', 'تداخل الصلاحيات'];
    }
  });
  const [newTheme, setNewTheme] = useState('');
  const [exportingExcel, setExportingExcel] = useState(false);
  const axisChartRef = useRef<HTMLDivElement>(null);

  const roles = QUESTIONS.find((q) => q.id === 'a1_role')?.options ?? [];
  const regions = QUESTIONS.find((q) => q.id === 'a6_region')?.options ?? [];

  const filtered = useMemo(() => {
    return responses.filter((r) => {
      if (roleFilter !== 'all' && r.a1_role !== Number(roleFilter)) return false;
      if (regionFilter !== 'all' && r.a6_region !== Number(regionFilter)) return false;
      if (dateFrom && r.submitted_at.getTime() < new Date(`${dateFrom}T00:00:00`).getTime()) {
        return false;
      }
      if (dateTo && r.submitted_at.getTime() > new Date(`${dateTo}T23:59:59`).getTime()) {
        return false;
      }
      return true;
    });
  }, [responses, roleFilter, regionFilter, dateFrom, dateTo]);

  const kpi = useMemo(() => computeKpis(filtered), [filtered]);
  const demographics = useMemo(() => computeDemographics(filtered), [filtered]);
  const likertStats = useMemo(() => computeLikertStats(filtered), [filtered]);
  const axisStats = useMemo(
    () => computeAxisStats(filtered, reverseNegative),
    [filtered, reverseNegative]
  );
  const heatmap = useMemo(
    () => computeGroupComparisonHeatmap(filtered, groupBy, reverseNegative),
    [filtered, groupBy, reverseNegative]
  );
  const qualitative = useMemo(() => computeQualitativeSummary(filtered), [filtered]);

  const addTheme = (e: React.FormEvent) => {
    e.preventDefault();
    const t = newTheme.trim();
    if (!t || themes.includes(t)) return;
    const updated = [...themes, t];
    setThemes(updated);
    setNewTheme('');
    try {
      localStorage.setItem(THEMES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  };

  const removeTheme = (target: string) => {
    const updated = themes.filter((t) => t !== target);
    setThemes(updated);
    try {
      localStorage.setItem(THEMES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  };

  const handleExportStatsExcel = async () => {
    if (filtered.length === 0 || exportingExcel) return;
    setExportingExcel(true);
    try {
      const { blob, filename } = await exportResponsesToExcelTemplate(filtered);
      triggerBlobDownload(blob, filename);
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportChartPng = () => {
    const svgEl = axisChartRef.current?.querySelector('svg');
    if (!svgEl) return;
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement('canvas');
    const rect = svgEl.getBoundingClientRect();
    canvas.width = Math.max(800, rect.width * 2);
    canvas.height = Math.max(420, rect.height * 2);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) triggerBlobDownload(blob, 'axis_statistics.png');
      }, 'image/png');
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`;
  };

  const heatColor = (val: number | null) => {
    if (val === null) return 'bg-[var(--bg-subtle)]/40 text-[var(--text-secondary)]';
    if (val >= 3.4) return 'bg-[#2A9D8F]/15 text-[#0F4C5C] dark:text-[#5FBFA9]';
    if (val >= 2.6) return 'bg-[#E9C46A]/20 text-[#1F2D3A] dark:text-[#E9F1EF]';
    return 'bg-[#D0665B]/15 text-[#9C3B31] dark:text-[#DE7A70]';
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-[20px] skeleton-shimmer" />
          ))}
        </div>
        <div className="h-72 rounded-[20px] skeleton-shimmer" />
      </div>
    );
  }

  if (responses.length === 0) {
    return (
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-12 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center mx-auto">
          <BarChart3 className="w-7 h-7" />
        </div>
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          لا توجد بيانات إحصائية بعد
        </h3>
        <p className="text-sm text-[var(--text-secondary)]">
          فور وصول أول مشاركة ستُحسب المؤشرات والمحاور وتوزيعات ليكرت تلقائياً.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Global Filters & Export Actions */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="تصفية الإحصائيات حسب الدور"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
          >
            <option value="all">كل الأدوار</option>
            {roles.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label.split('(')[0].trim()}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية الإحصائيات حسب المنطقة"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
          >
            <option value="all">كل المناطق</option>
            {regions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label.split('(')[0].trim()}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="من تاريخ"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="min-h-[40px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
          />
          <input
            type="date"
            aria-label="إلى تاريخ"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="min-h-[40px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportChartPng}
            className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>حفظ الرسم PNG</span>
          </button>
          <button
            type="button"
            disabled={exportingExcel || filtered.length === 0}
            onClick={handleExportStatsExcel}
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent-dark)] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingExcel ? 'جارٍ التصدير...' : 'تصدير Excel'}</span>
          </button>
        </div>
      </div>

      {filtered.length > 0 && filtered.length < 5 && (
        <div className="rounded-2xl bg-[var(--status-warning)]/20 px-4 py-3 text-xs text-[var(--text-primary)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--status-warning)] shrink-0" />
          <span>تنبيه: العينة الحالية أقل من 5 مشاركات (N = {filtered.length})؛ النسب المئوية استرشادية فقط.</span>
        </div>
      )}

      {/* 1. KPI Cards + 14-day Sparkline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-5">
          <div className="text-xs text-[var(--text-secondary)]">إجمالي المشاركات</div>
          <div className="text-3xl font-bold text-[var(--accent-dark)] tabular-nums mt-1">
            {kpi.total}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-2 tabular-nums">
            اليوم: {kpi.todayCount} · C1: {kpi.c1Count} / C2: {kpi.c2Count}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-5">
          <div className="text-xs text-[var(--text-secondary)]">متوسط مدة التعبئة</div>
          <div className="text-3xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {kpi.avgDurationMin} <span className="text-sm font-normal">د</span>
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-2 tabular-nums">
            معدل الإكمال: {kpi.completionRatePct}%
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-5">
          <div className="text-xs text-[var(--text-secondary)]">أول وآخر مشاركة</div>
          <div className="text-xs font-medium text-[var(--text-primary)] tabular-nums mt-2">
            الأولى: {kpi.firstSubmission ? formatLibyaTimestamp(kpi.firstSubmission) : '—'}
          </div>
          <div className="text-xs font-medium text-[var(--text-secondary)] tabular-nums mt-1.5">
            الأخيرة: {kpi.lastSubmission ? formatLibyaTimestamp(kpi.lastSubmission) : '—'}
          </div>
        </div>

        <div className="sm:col-span-2 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[var(--text-secondary)]">النشاط خلال آخر 14 يوماً</span>
            <span className="text-xs font-medium text-[var(--accent-primary)] tabular-nums">
              14 يوماً
            </span>
          </div>
          <div className="h-16 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={kpi.sparkline14d}>
                <XAxis dataKey="label" hide />
                <Tooltip
                  formatter={(v: unknown) => [`${v} مشاركة`, 'العدد']}
                  labelFormatter={(l) => `التاريخ: ${l}`}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#2A9D8F"
                  strokeWidth={2}
                  fill="#E6F3F1"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 2. Domain / Axis Means with Reverse Toggle */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              متوسط المحاور والتفسير اللفظي
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              المقياس من 1.00 إلى 5.00
            </p>
          </div>

          <div className="flex items-center gap-2 relative">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-subtle)] px-3.5 py-2 rounded-xl">
              <input
                type="checkbox"
                checked={reverseNegative}
                onChange={(e) => setReverseNegative(e.target.checked)}
                className="accent-[var(--accent-primary)] w-4 h-4"
              />
              <span>عكس العبارات السلبية</span>
            </label>
            <button
              type="button"
              onClick={() => setShowReverseHint((v) => !v)}
              aria-label="توضيح عكس العبارات السلبية"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            {showReverseHint && (
              <div className="absolute left-0 top-11 z-20 w-72 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-lg text-xs leading-relaxed text-[var(--text-secondary)]">
                العبارات ذات الاتجاه السلبي (B1.1، B1.5، C1.1، C1.2، C1.3، C1.5) تُعكس عند حساب متوسط المحاور (6 − الدرجة) لتوحيد اتجاه القياس الإيجابي.
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {axisStats.map((ax) => (
            <div
              key={ax.key}
              className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 space-y-2"
            >
              <div className="text-xs text-[var(--text-secondary)] line-clamp-2 min-h-[32px]">
                {ax.title}
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-[var(--accent-dark)] tabular-nums">
                  {ax.n > 0 ? ax.mean.toFixed(2) : '—'}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    ax.tone === 'high'
                      ? 'text-[#2A9D8F]'
                      : ax.tone === 'medium'
                        ? 'text-[#B5892A]'
                        : 'text-[#D0665B]'
                  }`}
                >
                  {ax.interpretation} · N={ax.n}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div ref={axisChartRef} className="h-64 w-full pt-2" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={axisStats.map((a) => ({ name: a.key, mean: a.mean }))}
              margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
            >
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(val: unknown) => [Number(val).toFixed(2), 'المتوسط']} />
              <Bar dataKey="mean" fill="#2A9D8F" radius={[8, 8, 0, 0]} maxBarSize={52} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 3. Demographic Distributions */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          التوزيعات الديموغرافية والمهنية
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {demographics.map((demo, dIdx) => (
            <div
              key={demo.field}
              className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[20px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {demo.code}. {demo.title}
                </h3>
                <span className="text-xs text-[var(--text-secondary)] tabular-nums shrink-0">
                  N = {demo.total}
                  {demo.isSmallSample ? ' · عينة صغيرة' : ''}
                </span>
              </div>

              {demo.field === 'a2_gender' || demo.field === 'a6_region' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="h-44" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={demo.buckets}
                          dataKey="count"
                          nameKey="label"
                          innerRadius={38}
                          outerRadius={66}
                          paddingAngle={3}
                        >
                          {demo.buckets.map((b, idx) => (
                            <Cell
                              key={b.value}
                              fill={CHART_COLORS[(idx + dIdx) % CHART_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: unknown) => [`${v}`, 'العدد']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 text-xs">
                    {demo.buckets.map((b, idx) => (
                      <div key={b.value} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: CHART_COLORS[(idx + dIdx) % CHART_COLORS.length] }}
                          />
                          <span className="truncate text-[var(--text-primary)]">
                            {b.label.split('(')[0].trim()}
                          </span>
                        </div>
                        <span className="tabular-nums text-[var(--text-secondary)] shrink-0">
                          {demo.isSmallSample ? `${b.count}` : `${b.count} (${b.pct}%)`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {demo.buckets.map((b) => (
                    <div key={b.value} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-[var(--text-primary)] truncate">
                          {b.label.split('(')[0].trim()}
                        </span>
                        <span className="tabular-nums text-[var(--text-secondary)] shrink-0">
                          {demo.isSmallSample ? `${b.count}` : `${b.count} (${b.pct}%)`}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent-primary)]"
                          style={{ width: `${b.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4. All 24 Likert Items */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            تفاصيل عبارات ليكرت (24 عبارة)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            الدرجات الخام كما أجاب بها المشاركون (معارض 1–2 / محايد 3 / موافق 4–5)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-3 px-3 font-medium">الرمز</th>
                <th className="py-3 px-3 font-medium min-w-[240px]">العبارة</th>
                <th className="py-3 px-2 font-medium">N</th>
                <th className="py-3 px-2 font-medium">المتوسط</th>
                <th className="py-3 px-2 font-medium">الانحراف</th>
                <th className="py-3 px-2 font-medium">الوسيط</th>
                <th className="py-3 px-3 font-medium min-w-[180px]">التوزيع 100%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {likertStats.map((item) => (
                <tr key={item.id} className="hover:bg-[var(--bg-canvas)]/60">
                  <td className="py-3 px-3 font-semibold text-[var(--accent-dark)] tabular-nums whitespace-nowrap">
                    {item.code}
                    {item.isNegative ? ' *' : ''}
                  </td>
                  <td className="py-3 px-3 text-[var(--text-primary)] leading-relaxed">
                    {item.prompt}
                  </td>
                  <td className="py-3 px-2 tabular-nums">{item.n}</td>
                  <td className="py-3 px-2 font-bold tabular-nums text-[var(--accent-dark)]">
                    {item.n > 0 ? item.mean.toFixed(2) : '—'}
                  </td>
                  <td className="py-3 px-2 tabular-nums text-[var(--text-secondary)]">
                    {item.n > 0 ? item.stdDev.toFixed(2) : '—'}
                  </td>
                  <td className="py-3 px-2 tabular-nums text-[var(--text-secondary)]">
                    {item.n > 0 ? item.median : '—'}
                  </td>
                  <td className="py-3 px-3">
                    {item.n > 0 ? (
                      <div className="space-y-1">
                        <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-subtle)]">
                          <div
                            style={{ width: `${item.disagreePct}%` }}
                            className="bg-[#D0665B]"
                            title={`معارض: ${item.disagreePct}%`}
                          />
                          <div
                            style={{ width: `${item.neutralPct}%` }}
                            className="bg-[#E9C46A]"
                            title={`محايد: ${item.neutralPct}%`}
                          />
                          <div
                            style={{ width: `${item.agreePct}%` }}
                            className="bg-[#2A9D8F]"
                            title={`موافق: ${item.agreePct}%`}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-[var(--text-secondary)] tabular-nums">
                          <span>{item.disagreePct}%</span>
                          <span>{item.neutralPct}%</span>
                          <span>{item.agreePct}%</span>
                        </div>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Comparisons Heatmap */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            مقارنات المحاور حسب الفئات (Heatmap)
          </h2>
          <select
            aria-label="تجميع المقارنات حسب"
            value={groupBy}
            onChange={(e) =>
              setGroupBy(
                e.target.value as
                  | 'a1_role'
                  | 'a6_region'
                  | 'a7_wcc_training'
                  | 'a4_experience'
                  | 'a5_workplace'
              )
            }
            className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
          >
            <option value="a1_role">الدور الوظيفي (A1)</option>
            <option value="a6_region">النطاق الجغرافي (A6)</option>
            <option value="a7_wcc_training">التدريب السابق (A7)</option>
            <option value="a4_experience">سنوات الخبرة (A4)</option>
            <option value="a5_workplace">بيئة العمل (A5)</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-3 px-3 font-medium">الفئة</th>
                <th className="py-3 px-2 font-medium">N</th>
                <th className="py-3 px-2 font-medium">B1</th>
                <th className="py-3 px-2 font-medium">B2</th>
                <th className="py-3 px-2 font-medium">B3</th>
                <th className="py-3 px-2 font-medium">B العام</th>
                <th className="py-3 px-2 font-medium">C1</th>
                <th className="py-3 px-2 font-medium">C2</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {heatmap.map((row) => (
                <tr key={row.groupValue}>
                  <td className="py-3 px-3 font-medium text-[var(--text-primary)] max-w-[220px]">
                    {row.groupLabel.split('(')[0].trim()}
                    {row.isSmallSample && (
                      <span className="mr-1.5 text-[10px] text-[#B5892A]">(عينة صغيرة)</span>
                    )}
                  </td>
                  <td className="py-3 px-2 tabular-nums">{row.count}</td>
                  {(['B1', 'B2', 'B3', 'B_ALL', 'C1', 'C2'] as const).map((k) => {
                    const v = row.axes[k];
                    return (
                      <td key={k} className="py-2 px-1.5 tabular-nums">
                        <div className={`rounded-lg py-1.5 px-2 text-center font-semibold ${heatColor(v)}`}>
                          {v !== null ? v.toFixed(2) : '—'}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. Qualitative Summary + Word Frequency + Theme Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            ملخص الأسئلة المفتوحة وتكرار الكلمات
          </h2>

          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            {(
              [
                ['D1', qualitative.counts.d1],
                ['D2', qualitative.counts.d2],
                ['D3', qualitative.counts.d3],
                ['D4', qualitative.counts.d4],
              ] as Array<[string, number]>
            ).map(([label, cnt]) => (
              <div key={label} className="rounded-xl bg-[var(--bg-subtle)] p-2.5">
                <div className="text-[var(--text-secondary)]">{label}</div>
                <div className="text-base font-bold text-[var(--accent-dark)] tabular-nums mt-0.5">
                  {cnt}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              أبرز الكلمات المتكررة في إجابات المشاركين:
            </div>
            {qualitative.topWords.length > 0 ? (
              <div className="flex flex-wrap gap-2 text-xs">
                {qualitative.topWords.map((item) => (
                  <span
                    key={item.word}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-tint)] text-[var(--accent-dark)] tabular-nums"
                  >
                    {item.word} ({item.count})
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">لا توجد نصوص كافية بعد.</p>
            )}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            تصنيف الثيمات البحثية (مساحة الباحث)
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            أضف المحاور أو الثيمات النوعية المتكررة لتنظيم التحليل النوعي محلياً أثناء المراجعة.
          </p>

          <form onSubmit={addTheme} className="flex gap-2">
            <input
              type="text"
              value={newTheme}
              onChange={(e) => setNewTheme(e.target.value)}
              placeholder="مثال: الحاجة لبروتوكول وطني للولادة الطبيعية"
              className="flex-1 min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-[var(--accent-dark)] text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة</span>
            </button>
          </form>

          <div className="space-y-2">
            {themes.map((t) => (
              <div
                key={t}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 text-xs"
              >
                <span className="text-[var(--text-primary)]">{t}</span>
                <button
                  type="button"
                  onClick={() => removeTheme(t)}
                  aria-label={`حذف ثيم ${t}`}
                  className="text-[var(--text-secondary)] hover:text-[var(--status-error)] p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
