import JSZip from 'jszip';
import { getOptionLabel, QUESTIONS } from '../data/questions';
import { SurveyResponseDoc } from '../types/survey';

const TEMPLATE_URLS = [
  '/templates/Libya_Midwifery_Survey_Template.xlsx',
  '/Libya_Midwifery_Survey_Template.xlsx',
];

const PROTECTED_FORMULA_COLS = new Set(['D', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AV']);

interface DictionaryColumn {
  colLetter: string;
  field: string;
  source: string; // 'من التطبيق' | 'تلقائي'
}

export interface TemplateInspection {
  sheetNames: string[];
  chartCount: number;
  hasCharts: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function colToIndex(col: string): number {
  let num = 0;
  for (let i = 0; i < col.length; i += 1) {
    num = num * 26 + (col.charCodeAt(i) - 64);
  }
  return num;
}

export function toLibyaExcelSerial(date: Date): number {
  // Africa/Tripoli is UTC+2 year-round
  const libyaMs = date.getTime() + 2 * 60 * 60 * 1000;
  const excelEpochMs = Date.UTC(1899, 11, 30, 0, 0, 0);
  return (libyaMs - excelEpochMs) / 86400000;
}

export function formatLibyaTimestamp(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tripoli',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    const inner = match[1];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    let combined = '';
    while ((tMatch = tRegex.exec(inner)) !== null) {
      combined += unescapeXml(tMatch[1]);
    }
    strings.push(combined);
  }
  return strings;
}

function readSheetCells(
  sheetXml: string,
  sharedStrings: string[]
): Map<string, Map<number, string>> {
  const cols = new Map<string, Map<number, string>>();
  const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let match: RegExpExecArray | null;

  while ((match = cellRegex.exec(sheetXml)) !== null) {
    const attrs = match[1] ?? '';
    const inner = match[2] ?? '';
    const refMatch = /\br="([A-Z]+)(\d+)"/.exec(attrs);
    if (!refMatch) continue;
    const col = refMatch[1];
    const row = Number(refMatch[2]);
    const typeMatch = /\bt="([^"]+)"/.exec(attrs);
    const cellType = typeMatch ? typeMatch[1] : '';

    let value = '';
    if (cellType === 'inlineStr') {
      const tMatches = Array.from(inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g));
      value = tMatches.map((m) => m[1]).join('');
    } else {
      const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
      if (vMatch) {
        const rawV = vMatch[1];
        if (cellType === 's') {
          value = sharedStrings[Number(rawV)] ?? '';
        } else {
          value = rawV;
        }
      }
    }

    if (value) {
      value = unescapeXml(value).trim();
      if (!cols.has(col)) cols.set(col, new Map());
      cols.get(col)!.set(row, value);
    }
  }
  return cols;
}

function resolveSheetTargets(
  workbookXml: string,
  relsXml: string
): Map<string, string> {
  const relMap = new Map<string, string>();
  // Parse each <Relationship .../> regardless of attribute order (Id before/after Target)
  const relTagRegex = /<Relationship\b([^>]*?)\/?>/g;
  let rm: RegExpExecArray | null;
  while ((rm = relTagRegex.exec(relsXml)) !== null) {
    const attrs = rm[1];
    const idM = /\bId="([^"]+)"/.exec(attrs);
    const targetM = /\bTarget="([^"]+)"/.exec(attrs);
    if (!idM || !targetM) continue;
    const rawTarget = targetM[1].replace(/^\/+/, '');
    const normalized = rawTarget.startsWith('xl/') ? rawTarget : `xl/${rawTarget}`;
    relMap.set(idM[1], normalized);
  }

  const sheetMap = new Map<string, string>();
  const sheetRegex = /<sheet\b([^>]*)\/?>/g;
  let sm: RegExpExecArray | null;
  while ((sm = sheetRegex.exec(workbookXml)) !== null) {
    const attrs = sm[1];
    const nameMatch = /\bname="([^"]+)"/.exec(attrs);
    const ridMatch = /\br:id="([^"]+)"/.exec(attrs);
    if (nameMatch && ridMatch && relMap.has(ridMatch[1])) {
      sheetMap.set(unescapeXml(nameMatch[1]), relMap.get(ridMatch[1])!);
    }
  }
  return sheetMap;
}

function parseDictionary(
  dictXml: string,
  sharedStrings: string[]
): DictionaryColumn[] {
  const cells = readSheetCells(dictXml, sharedStrings);
  const colB = cells.get('B') ?? new Map<number, string>();
  const colC = cells.get('C') ?? new Map<number, string>();
  const colH = cells.get('H') ?? new Map<number, string>();

  const result: DictionaryColumn[] = [];
  const allRows = Array.from(colB.keys()).sort((a, b) => a - b);

  for (const r of allRows) {
    const colLetter = (colB.get(r) ?? '').trim().toUpperCase();
    const field = (colC.get(r) ?? '').trim();
    const source = (colH.get(r) ?? '').trim();
    if (!colLetter || !/^[A-Z]{1,3}$/.test(colLetter)) continue;
    if (!field || field === 'حقل Firestore') continue;
    result.push({ colLetter, field, source });
  }

  return result;
}

function parseListsSheet(
  listsXml: string,
  sharedStrings: string[]
): Map<string, string[]> {
  const cells = readSheetCells(listsXml, sharedStrings);
  const listsByField = new Map<string, string[]>();

  const matchHeaderToField = (header: string): string | null => {
    const h = header.trim();
    if (!h) return null;
    if (h.includes('a1_role') || h.startsWith('A1') || h.includes('الدور')) return 'a1_role';
    if (h.includes('a2_gender') || h.includes('الجنس')) return 'a2_gender';
    if (h.includes('a2_age') || h.includes('العمر')) return 'a2_age';
    if (h.includes('a3_qualification') || h.startsWith('A3') || h.includes('المؤهل')) {
      return 'a3_qualification';
    }
    if (h.includes('a4_experience') || h.startsWith('A4') || h.includes('الخبرة')) {
      return 'a4_experience';
    }
    if (h.includes('a5_workplace') || h.startsWith('A5') || h.includes('بيئة العمل')) {
      return 'a5_workplace';
    }
    if (
      h.includes('a6_region') ||
      h.startsWith('A6') ||
      h.includes('المنطقة') ||
      h.includes('النطاق')
    ) {
      return 'a6_region';
    }
    if (
      h.includes('a7_wcc_training') ||
      h.startsWith('A7') ||
      h.includes('التدريب') ||
      h.includes('WCC')
    ) {
      return 'a7_wcc_training';
    }
    return null;
  };

  for (const [, rowMap] of cells.entries()) {
    const header = (rowMap.get(1) ?? '').trim();
    const matchedField = matchHeaderToField(header);
    if (!matchedField) continue;

    const options: string[] = [];
    const sortedRows = Array.from(rowMap.keys())
      .filter((r) => r >= 2)
      .sort((a, b) => a - b);
    for (const r of sortedRows) {
      const val = rowMap.get(r);
      if (val) options.push(val);
    }
    if (options.length > 0) {
      listsByField.set(matchedField, options);
    }
  }

  return listsByField;
}

function resolveChoiceText(
  field: string,
  val: unknown,
  listsByField: Map<string, string[]>
): string {
  if (typeof val !== 'number') return '';
  const list = listsByField.get(field);
  if (list && list[val - 1]) {
    return list[val - 1];
  }
  return getOptionLabel(field, val);
}

function buildCellXml(
  ref: string,
  styleAttr: string,
  value: string | number | null
): string {
  const sPart = styleAttr ? ` s="${styleAttr}"` : '';
  if (value === null || value === undefined || value === '') {
    return `<c r="${ref}"${sPart}/>`;
  }
  if (typeof value === 'number' && !Number.isNaN(value)) {
    return `<c r="${ref}"${sPart}><v>${value}</v></c>`;
  }
  return `<c r="${ref}"${sPart} t="inlineStr"><is><t xml:space="preserve">${escapeXml(
    String(value)
  )}</t></is></c>`;
}

function injectRowsIntoDataSheet(
  dataSheetXml: string,
  sortedResponses: SurveyResponseDoc[],
  appColumns: DictionaryColumn[],
  listsByField: Map<string, string[]>
): string {
  const startRow = 6;
  const maxRows = 1000;
  const rowsToWrite = sortedResponses.slice(0, maxRows);

  // Capture row 6 existing cell styles as fallback template for rows > 6
  const row6StyleMap = new Map<string, string>();
  const formulaColSet = new Set<string>(PROTECTED_FORMULA_COLS);

  const row6Match = /<row\b[^>]*\br="6"[^>]*>([\s\S]*?)<\/row>/.exec(dataSheetXml);
  if (row6Match) {
    const cRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cRegex.exec(row6Match[1])) !== null) {
      const attrs = cm[1] ?? '';
      const inner = cm[2] ?? '';
      const rM = /\br="([A-Z]+)6"/.exec(attrs);
      const sM = /\bs="([^"]+)"/.exec(attrs);
      if (rM) {
        if (sM) row6StyleMap.set(rM[1], sM[1]);
        if (/<f\b/.test(inner)) {
          formulaColSet.add(rM[1]);
        }
      }
    }
  }

  const sheetDataMatch = /(<sheetData\b[^>]*>)([\s\S]*?)(<\/sheetData>)/.exec(dataSheetXml);
  if (!sheetDataMatch) return dataSheetXml;

  const sheetDataOpen = sheetDataMatch[1];
  const sheetDataBody = sheetDataMatch[2];
  const sheetDataClose = sheetDataMatch[3];

  // Parse existing <row> blocks by row number (supports both <row ...>...</row> and <row .../>)
  const existingRows = new Map<number, string>();
  const rowRegex = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRegex.exec(sheetDataBody)) !== null) {
    const attrs = rm[1] ?? '';
    const rNumMatch = /\br="(\d+)"/.exec(attrs);
    if (rNumMatch) {
      existingRows.set(Number(rNumMatch[1]), rm[0]);
    }
  }

  // Filter out any column marked protected or containing a formula in row 6
  const safeAppColumns = appColumns.filter(
    (col) => !formulaColSet.has(col.colLetter)
  );

  const choiceFields = new Set([
    'a1_role',
    'a2_gender',
    'a2_age',
    'a3_qualification',
    'a4_experience',
    'a5_workplace',
    'a6_region',
    'a7_wcc_training',
  ]);

  const getFieldCellValue = (
    resp: SurveyResponseDoc,
    seqIndex: number,
    field: string
  ): string | number | null => {
    const lower = field.toLowerCase();
    if (lower === 'id' || lower === 'seq' || lower === 'participant_id') {
      return String(seqIndex + 1).padStart(4, '0');
    }
    if (field === 'submitted_at') {
      return resp.submitted_at instanceof Date ? toLibyaExcelSerial(resp.submitted_at) : null;
    }
    if (field === 'consentAt') {
      return resp.consentAt instanceof Date ? toLibyaExcelSerial(resp.consentAt) : null;
    }
    if (choiceFields.has(field)) {
      return resolveChoiceText(field, resp[field as keyof SurveyResponseDoc], listsByField);
    }
    if (field === 'd1_barriers') {
      return Array.isArray(resp.d1_barriers) ? resp.d1_barriers.filter(Boolean).join('\n') : '';
    }
    const raw = resp[field as keyof SurveyResponseDoc];
    if (raw === undefined || raw === null) return null;
    if (typeof raw === 'number') return raw;
    if (raw instanceof Date) return toLibyaExcelSerial(raw);
    return String(raw);
  };

  for (let i = 0; i < rowsToWrite.length; i += 1) {
    const rowNum = startRow + i;
    const resp = rowsToWrite[i];
    const existingRowXml = existingRows.get(rowNum);

    // Extract existing cells in this row (preserving ALL formula columns untouched!)
    const rowCells = new Map<string, { style: string; rawXml: string; hasFormula: boolean }>();
    let rowAttrs = `r="${rowNum}"`;

    if (existingRowXml) {
      const openM = /<row\b([^>]*?)(?:\/>|>)/.exec(existingRowXml);
      if (openM) {
        rowAttrs = openM[1].replace(/\/$/, '').trim() || `r="${rowNum}"`;
      }
      const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cm: RegExpExecArray | null;
      while ((cm = cellRegex.exec(existingRowXml)) !== null) {
        const attrs = cm[1] ?? '';
        const inner = cm[2] ?? '';
        const rM = /\br="([A-Z]+)\d+"/.exec(attrs);
        const sM = /\bs="([^"]+)"/.exec(attrs);
        if (rM) {
          rowCells.set(rM[1], {
            style: sM ? sM[1] : '',
            rawXml: cm[0],
            hasFormula: /<f\b/.test(inner),
          });
        }
      }
    }

    // Inject ONLY safe 'من التطبيق' columns (never touching formula cells)
    for (const col of safeAppColumns) {
      const existingCell = rowCells.get(col.colLetter);
      if (existingCell?.hasFormula) {
        continue;
      }
      const ref = `${col.colLetter}${rowNum}`;
      const style = existingCell?.style || row6StyleMap.get(col.colLetter) || '';
      const val = getFieldCellValue(resp, i, col.field);
      rowCells.set(col.colLetter, {
        style,
        rawXml: buildCellXml(ref, style, val),
        hasFormula: false,
      });
    }

    const orderedCells = Array.from(rowCells.entries())
      .sort((a, b) => colToIndex(a[0]) - colToIndex(b[0]))
      .map(([, cell]) => cell.rawXml);

    existingRows.set(rowNum, `<row ${rowAttrs}>${orderedCells.join('')}</row>`);
  }

  const rebuiltRows = Array.from(existingRows.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, xml]) => xml)
    .join('');

  return dataSheetXml.replace(
    sheetDataMatch[0],
    `${sheetDataOpen}${rebuiltRows}${sheetDataClose}`
  );
}

function ensureFullCalcOnLoad(workbookXml: string): string {
  if (/<calcPr\b/.test(workbookXml)) {
    if (/fullCalcOnLoad=/.test(workbookXml)) {
      return workbookXml.replace(/fullCalcOnLoad="[^"]*"/, 'fullCalcOnLoad="1"');
    }
    return workbookXml.replace(/<calcPr\b/, '<calcPr fullCalcOnLoad="1" ');
  }
  return workbookXml.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
}

export async function inspectExcelTemplateBuffer(
  buffer: ArrayBuffer
): Promise<TemplateInspection> {
  const zip = await JSZip.loadAsync(buffer);
  const workbookXml = await zip.file('xl/workbook.xml')?.async('string');
  const sheetNames: string[] = [];
  if (workbookXml) {
    const sheetRegex = /<sheet\b([^>]*)\/?>/g;
    let m: RegExpExecArray | null;
    while ((m = sheetRegex.exec(workbookXml)) !== null) {
      const nameM = /\bname="([^"]+)"/.exec(m[1]);
      if (nameM) sheetNames.push(unescapeXml(nameM[1]));
    }
  }
  const chartFiles = Object.keys(zip.files).filter((name) =>
    /^xl\/charts\/chart\d*\.xml$/i.test(name)
  );
  return {
    sheetNames,
    chartCount: chartFiles.length,
    hasCharts: chartFiles.length > 0,
  };
}

export async function fetchDefaultTemplateBuffer(): Promise<ArrayBuffer> {
  for (const url of TEMPLATE_URLS) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        // Ensure SPA fallback didn't return index.html
        if (!contentType.includes('text/html')) {
          return await res.arrayBuffer();
        }
      }
    } catch {
      // Try next URL
    }
  }
  throw new Error('تعذر تحميل قالب Excel من المجلد public/templates.');
}

export async function exportResponsesToExcelTemplate(
  responses: SurveyResponseDoc[],
  options?: {
    customTemplateBuffer?: ArrayBuffer;
    onProgress?: (pct: number) => void;
  }
): Promise<{
  blob: Blob;
  filename: string;
  usedRowCount: number;
  inspection: TemplateInspection;
}> {
  const onProgress = options?.onProgress ?? (() => {});
  onProgress(10);

  const templateBuffer = options?.customTemplateBuffer
    ? options.customTemplateBuffer
    : await fetchDefaultTemplateBuffer();
  onProgress(30);

  const zip = await JSZip.loadAsync(templateBuffer);
  const workbookXml = await zip.file('xl/workbook.xml')?.async('string');
  const relsXml = await zip.file('xl/_rels/workbook.xml.rels')?.async('string');
  if (!workbookXml || !relsXml) {
    throw new Error('ملف القالب غير صالح: بنية xl/workbook.xml مفقودة.');
  }

  const sharedStringsXml = await zip.file('xl/sharedStrings.xml')?.async('string');
  const sharedStrings = parseSharedStrings(sharedStringsXml);
  const sheetTargets = resolveSheetTargets(workbookXml, relsXml);

  const dataPath = sheetTargets.get('البيانات');
  const dictPath = sheetTargets.get('القاموس');
  const listsPath = sheetTargets.get('القوائم');

  if (!dataPath || !dictPath || !listsPath) {
    throw new Error('القالب لا يحتوي على الأوراق المطلوبة (البيانات / القاموس / القوائم).');
  }
  onProgress(50);

  const [dataXml, dictXml, listsXml] = await Promise.all([
    zip.file(dataPath)!.async('string'),
    zip.file(dictPath)!.async('string'),
    zip.file(listsPath)!.async('string'),
  ]);

  const dictionary = parseDictionary(dictXml, sharedStrings);
  const appColumns = dictionary.filter(
    (d) => d.source.includes('من التطبيق') && !d.source.includes('تلقائي')
  );
  const listsByField = parseListsSheet(listsXml, sharedStrings);

  // Sort ascending by submitted_at so ID = 0001, 0002...
  const sorted = [...responses].sort(
    (a, b) => a.submitted_at.getTime() - b.submitted_at.getTime()
  );
  onProgress(70);

  const updatedDataXml = injectRowsIntoDataSheet(
    dataXml,
    sorted,
    appColumns,
    listsByField
  );
  const updatedWorkbookXml = ensureFullCalcOnLoad(workbookXml);

  // Touch ONLY البيانات and calcPr; all other sheets, drawings, charts, styles remain byte-for-byte untouched!
  zip.file(dataPath, updatedDataXml);
  zip.file('xl/workbook.xml', updatedWorkbookXml);
  onProgress(85);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const inspection = await inspectExcelTemplateBuffer(await blob.arrayBuffer());
  onProgress(100);

  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tripoli',
  }).format(new Date());

  return {
    blob,
    filename: `Libya_Midwifery_Survey_${dateStr}.xlsx`,
    usedRowCount: Math.min(sorted.length, 1000),
    inspection,
  };
}

function csvEscape(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportResponsesToCsv(responses: SurveyResponseDoc[]): {
  blob: Blob;
  filename: string;
} {
  const sorted = [...responses].sort(
    (a, b) => a.submitted_at.getTime() - b.submitted_at.getTime()
  );

  const headers = [
    'ID',
    'submitted_at',
    'duration_min',
    'module',
    'a1_role',
    'a2_gender',
    'a2_age',
    'a3_qualification',
    'a4_experience',
    'a5_workplace',
    'a6_region',
    'a7_wcc_training',
    'a8_participant_code',
    'a8_institution_type',
    ...QUESTIONS.filter((q) => q.section === 'B').map((q) => q.id),
    'c1_1',
    'c1_2',
    'c1_3',
    'c1_4',
    'c1_5',
    'c2_1',
    'c2_2',
    'c2_3',
    'c2_4',
    'c2_5',
    'd1_barriers',
    'd2_relationship',
    'd3_reforms',
    'd4_pilot_unit',
  ];

  const rows = sorted.map((r, idx) => {
    const seq = String(idx + 1).padStart(4, '0');
    const values = [
      seq,
      formatLibyaTimestamp(r.submitted_at),
      r.duration_min,
      r.module,
      getOptionLabel('a1_role', r.a1_role),
      getOptionLabel('a2_gender', r.a2_gender),
      getOptionLabel('a2_age', r.a2_age),
      getOptionLabel('a3_qualification', r.a3_qualification),
      getOptionLabel('a4_experience', r.a4_experience),
      getOptionLabel('a5_workplace', r.a5_workplace),
      getOptionLabel('a6_region', r.a6_region),
      getOptionLabel('a7_wcc_training', r.a7_wcc_training),
      r.a8_participant_code ?? '',
      r.a8_institution_type ?? '',
      r.b1_1,
      r.b1_2,
      r.b1_3,
      r.b1_4,
      r.b1_5,
      r.b2_1,
      r.b2_2,
      r.b2_3,
      r.b2_4,
      r.b3_1,
      r.b3_2,
      r.b3_3,
      r.b3_4,
      r.b3_5,
      r.c1_1 ?? '',
      r.c1_2 ?? '',
      r.c1_3 ?? '',
      r.c1_4 ?? '',
      r.c1_5 ?? '',
      r.c2_1 ?? '',
      r.c2_2 ?? '',
      r.c2_3 ?? '',
      r.c2_4 ?? '',
      r.c2_5 ?? '',
      Array.isArray(r.d1_barriers) ? r.d1_barriers.join(' | ') : '',
      r.d2_relationship ?? '',
      r.d3_reforms ?? '',
      r.d4_pilot_unit ?? '',
    ];
    return values.map(csvEscape).join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tripoli',
  }).format(new Date());

  return {
    blob,
    filename: `Libya_Midwifery_Survey_${dateStr}.csv`,
  };
}

export function sanitizeResponseForJson(
  r: SurveyResponseDoc,
  seqNumber?: number
): Record<string, unknown> {
  const obj: Record<string, unknown> = {
    id: seqNumber !== undefined ? String(seqNumber).padStart(4, '0') : undefined,
    uid: r.uid,
    submitted_at: r.submitted_at.toISOString(),
    consentAt: r.consentAt.toISOString(),
    consentVersion: r.consentVersion,
    duration_min: r.duration_min,
    module: r.module,
    appVersion: r.appVersion,
    a1_role: r.a1_role,
    a2_gender: r.a2_gender,
    a2_age: r.a2_age,
    a3_qualification: r.a3_qualification,
    a4_experience: r.a4_experience,
    a5_workplace: r.a5_workplace,
    a6_region: r.a6_region,
    a7_wcc_training: r.a7_wcc_training,
  };

  if (r.a8_participant_code) obj.a8_participant_code = r.a8_participant_code;
  if (r.a8_institution_type) obj.a8_institution_type = r.a8_institution_type;

  obj.b1_1 = r.b1_1;
  obj.b1_2 = r.b1_2;
  obj.b1_3 = r.b1_3;
  obj.b1_4 = r.b1_4;
  obj.b1_5 = r.b1_5;
  obj.b2_1 = r.b2_1;
  obj.b2_2 = r.b2_2;
  obj.b2_3 = r.b2_3;
  obj.b2_4 = r.b2_4;
  obj.b3_1 = r.b3_1;
  obj.b3_2 = r.b3_2;
  obj.b3_3 = r.b3_3;
  obj.b3_4 = r.b3_4;
  obj.b3_5 = r.b3_5;

  if (r.module === 'C1') {
    obj.c1_1 = r.c1_1;
    obj.c1_2 = r.c1_2;
    obj.c1_3 = r.c1_3;
    obj.c1_4 = r.c1_4;
    obj.c1_5 = r.c1_5;
  } else {
    obj.c2_1 = r.c2_1;
    obj.c2_2 = r.c2_2;
    obj.c2_3 = r.c2_3;
    obj.c2_4 = r.c2_4;
    obj.c2_5 = r.c2_5;
  }

  if (r.d1_barriers) obj.d1_barriers = r.d1_barriers;
  if (r.d2_relationship) obj.d2_relationship = r.d2_relationship;
  if (r.d3_reforms) obj.d3_reforms = r.d3_reforms;
  if (r.d4_pilot_unit) obj.d4_pilot_unit = r.d4_pilot_unit;

  return obj;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
