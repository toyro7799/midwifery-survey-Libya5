import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Upload,
} from 'lucide-react';
import {
  exportResponsesToCsv,
  exportResponsesToExcelTemplate,
  fetchDefaultTemplateBuffer,
  inspectExcelTemplateBuffer,
  sanitizeResponseForJson,
  TemplateInspection,
  triggerBlobDownload,
} from '../../lib/excelExport';
import { SurveyResponseDoc } from '../../types/survey';

interface ExportTabProps {
  responses: SurveyResponseDoc[];
}

export const ExportTab: React.FC<ExportTabProps> = ({ responses }) => {
  const [progress, setProgress] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [customTemplateName, setCustomTemplateName] = useState<string | null>(null);
  const [customBuffer, setCustomBuffer] = useState<ArrayBuffer | undefined>(undefined);
  const [inspection, setInspection] = useState<TemplateInspection | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const buf = customBuffer ?? (await fetchDefaultTemplateBuffer());
        const info = await inspectExcelTemplateBuffer(buf);
        if (active) setInspection(info);
      } catch {
        // Ignore inspection failure
      }
    })();
    return () => {
      active = false;
    };
  }, [customBuffer]);

  const handleTemplateSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const buf = await file.arrayBuffer();
    setCustomBuffer(buf);
    setCustomTemplateName(file.name);
  };

  const handleExportExcel = async () => {
    if (responses.length === 0 || progress !== null) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setProgress(5);
    try {
      const { blob, filename, usedRowCount, inspection: outInfo } =
        await exportResponsesToExcelTemplate(responses, {
          customTemplateBuffer: customBuffer,
          onProgress: (p) => setProgress(p),
        });
      triggerBlobDownload(blob, filename);
      setStatusMsg(
        `تم تصدير ${usedRowCount} مشاركة داخل القالب (${outInfo.sheetNames.length} أوراق، ${outInfo.chartCount} رسم بياني محفوظ).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تجهيز ملف Excel.'
      );
    } finally {
      setTimeout(() => setProgress(null), 600);
    }
  };

  const handleExportCsv = () => {
    if (responses.length === 0) return;
    const { blob, filename } = exportResponsesToCsv(responses);
    triggerBlobDownload(blob, filename);
    setStatusMsg(`تم تصدير ${responses.length} مشاركة بصيغة CSV بنجاح.`);
  };

  const handleExportJson = () => {
    if (responses.length === 0) return;
    const sorted = [...responses].sort(
      (a, b) => a.submitted_at.getTime() - b.submitted_at.getTime()
    );
    const payload = sorted.map((r, i) => sanitizeResponseForJson(r, i + 1));
    const dateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Tripoli',
    }).format(new Date());
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, `Libya_Midwifery_Survey_${dateStr}.json`);
    setStatusMsg(`تم تصدير ${responses.length} مشاركة بصيغة JSON بنجاح.`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[24px] p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            تصدير البيانات البحثية
          </h2>
          <p className="text-sm leading-7 text-[var(--text-secondary)]">
            يُحقن جميع المشاركين ({responses.length} رد) داخل ورقة «البيانات» من قالب Excel الرسمي بدءاً من الصف 6 مع الحفاظ التام على الرسوم البيانية والمعادلات (`D` و`AQ:AV`) والقوائم المنسدلة دون تضمين البريد الإلكتروني.
          </p>
        </div>

        {inspection && !inspection.hasCharts && (
          <div className="rounded-2xl bg-[var(--status-warning)]/20 px-4 py-3.5 text-xs leading-relaxed text-[var(--text-primary)] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#B5892A] shrink-0 mt-0.5" />
            <div>
              <strong>تنبيه حول ملف القالب الحالي:</strong> النسخة المدمجة حالياً هي قالب بديل بدون رسوم بيانية (`0` رسوم) لأن ملف <code>Libya_Midwifery_Survey_Template.xlsx</code> الأصلي ذو الـ 8 رسوم غير مرفوع في المجلد. استخدم زر <strong>«اختيار القالب الأصلي (.xlsx)»</strong> أدناه أو ضع ملفك في <code>public/templates/Libya_Midwifery_Survey_Template.xlsx</code> ليتم الحقن فيه مباشرة مع الحفاظ على الرسوم الثمانية كاملة.
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-3 p-5 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-tint)]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[var(--accent-dark)] text-white flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  تصدير إلى قالب Excel الرسمي (.xlsx)
                </h3>
                <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                  القالب المفعّل:{' '}
                  {customTemplateName ?? 'Libya_Midwifery_Survey_Template.xlsx (المدمج)'}
                  {inspection
                    ? ` · ${inspection.sheetNames.length} أوراق · ${inspection.chartCount} رسوم بيانية`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                onChange={handleTemplateSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>اختيار القالب الأصلي (.xlsx)</span>
              </button>

              <button
                type="button"
                disabled={responses.length === 0 || progress !== null}
                onClick={handleExportExcel}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--accent-dark)] text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{progress !== null ? 'جارٍ التجهيز...' : 'تصدير إلى Excel'}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={responses.length === 0}
            onClick={handleExportCsv}
            className="p-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 hover:border-[var(--accent-primary)] text-right space-y-2 transition-colors disabled:opacity-40"
          >
            <div className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] text-[var(--accent-dark)] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              تصدير CSV (UTF-8 BOM)
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              ملف نصي مفصول بفواصل متوافق تماماً مع العربية في Excel وSPSS.
            </p>
          </button>

          <button
            type="button"
            disabled={responses.length === 0}
            onClick={handleExportJson}
            className="p-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 hover:border-[var(--accent-primary)] text-right space-y-2 transition-colors disabled:opacity-40"
          >
            <div className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] text-[var(--accent-dark)] flex items-center justify-center">
              <FileJson className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              تصدير JSON الكامل
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              جميع المستندات بالصيغة الهيكلية الكاملة مرتبة حسب تاريخ الإرسال.
            </p>
          </button>
        </div>

        {progress !== null && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[var(--text-secondary)] tabular-nums">
              <span>جارٍ حقن البيانات داخل أرشيف القالب...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent-primary)] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl bg-[var(--bg-tint)] text-[var(--accent-dark)] px-4 py-3 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--status-error)]/10 text-[var(--status-error)] px-4 py-3 text-sm"
          >
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
};
