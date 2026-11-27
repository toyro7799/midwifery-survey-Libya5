import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { exportResponsesToCsv, exportResponsesToExcelTemplate } from './excelExport';
import { generateSampleResponses } from './demoData';

test('exportResponsesToExcelTemplate injects 20 sample responses while preserving formulas and calcPr', async () => {
  const templatePath = path.resolve('public/templates/Libya_Midwifery_Survey_Template.xlsx');
  const buf = fs.readFileSync(templatePath);
  const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

  const sample = generateSampleResponses(20);
  const result = await exportResponsesToExcelTemplate(sample, {
    customTemplateBuffer: arrayBuffer,
  });

  assert.equal(result.usedRowCount, 20);
  assert.match(result.filename, /^Libya_Midwifery_Survey_\d{4}-\d{2}-\d{2}\.xlsx$/);

  const outArrayBuffer = await result.blob.arrayBuffer();
  const outZip = await JSZip.loadAsync(outArrayBuffer);

  const workbookXml = await outZip.file('xl/workbook.xml')!.async('string');
  assert.ok(workbookXml.includes('fullCalcOnLoad="1"'));

  const dataXml = await outZip.file('xl/worksheets/sheet2.xml')!.async('string');
  assert.ok(dataXml.includes('r="A6"') && dataXml.includes('0001'));
  assert.ok(dataXml.includes('r="A25"') && dataXml.includes('0020'));
  assert.ok(dataXml.includes('<c r="D6"') && dataXml.includes('<f>'));
  assert.ok(dataXml.includes('<c r="AQ6"') && dataXml.includes('<f>'));
  assert.ok(dataXml.includes('قابلة ممارسة'));
  assert.ok(dataXml.includes('نقص الكوادر المؤهلة في أقسام الولادة\n'));
});

test('exportResponsesToExcelTemplate preserves 8 charts, Target-before-Id rels, self-closing rows, and original D/AQ:AV/اقرأني formulas', async () => {
  // Build an .xlsx archive that mirrors the real template's tricky OpenXML patterns:
  // 1) Target before Id in workbook.xml.rels + leading /xl/
  // 2) 8 charts in xl/charts/chart1..8.xml + drawings
  // 3) Formula condition referencing اقرأني!$C$22="نعم" in D6 and AQ6:AV6
  // 4) Self-closing <row r="7"/>
  const baseZip = new JSZip();
  baseZip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'
  );
  baseZip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
  );
  const sheets = ['اقرأني', 'البيانات', 'الإحصائيات', 'ليكرت', 'المقارنات', 'التحليل النوعي', 'القاموس', 'القوائم'];
  baseZip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets
      .map((s, i) => `<sheet name="${s}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('')}</sheets></workbook>`
  );
  // Put Target BEFORE Id and use /xl/ prefix to test attribute-order resilience
  baseZip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map(
        (_, i) =>
          `<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet${i + 1}.xml" Id="rId${i + 1}"/>`
      )
      .join('')}</Relationships>`
  );

  // Add 8 charts + 2 drawings
  for (let c = 1; c <= 8; c += 1) {
    baseZip.file(`xl/charts/chart${c}.xml`, `<c:chartSpace id="${c}"/>`);
  }
  baseZip.file('xl/drawings/drawing1.xml', '<xdr:wsDr id="stats-6-charts"/>');
  baseZip.file('xl/drawings/drawing2.xml', '<xdr:wsDr id="likert-2-charts"/>');

  // Data sheet with اقرأني!$C$22="نعم" formulas in D6 & AQ6, and self-closing <row r="7"/>
  const dFormula = `IF(اقرأني!$C$22="نعم",IF(E6="","",IF(E6="قابلة ممارسة","C1","C2")),"")`;
  const aqFormula = `IF(اقرأني!$C$22="نعم",AVERAGE(O6:S6),"")`;
  baseZip.file(
    'xl/worksheets/sheet2.xml',
    `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="6"><c r="A6" s="9"/><c r="B6" s="10"/><c r="D6" s="11"><f>${dFormula.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</f></c><c r="E6" s="12"/><c r="AQ6" s="13"><f>${aqFormula}</f></c></row><row r="7"/></sheetData></worksheet>`
  );
  baseZip.file('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="22"><c r="C22" t="inlineStr"><is><t>نعم</t></t></is></c></row></sheetData></worksheet>');
  baseZip.file('xl/worksheets/sheet3.xml', '<worksheet><sheetData/><drawing r:id="rId1"/></worksheet>');
  baseZip.file('xl/worksheets/sheet4.xml', '<worksheet><sheetData/><drawing r:id="rId2"/></worksheet>');
  baseZip.file('xl/worksheets/sheet5.xml', '<worksheet><sheetData/></worksheet>');
  baseZip.file('xl/worksheets/sheet6.xml', '<worksheet><sheetData/></worksheet>');
  baseZip.file(
    'xl/worksheets/sheet7.xml',
    `<worksheet><sheetData><row r="2"><c r="B2" t="inlineStr"><is><t>A</t></is></c><c r="C2" t="inlineStr"><is><t>id</t></is></c><c r="H2" t="inlineStr"><is><t>من التطبيق</t></is></c></row><row r="3"><c r="B3" t="inlineStr"><is><t>B</t></is></c><c r="C3" t="inlineStr"><is><t>submitted_at</t></is></c><c r="H3" t="inlineStr"><is><t>من التطبيق</t></is></c></row><row r="4"><c r="B4" t="inlineStr"><is><t>D</t></is></c><c r="C4" t="inlineStr"><is><t>module</t></is></c><c r="H4" t="inlineStr"><is><t>تلقائي</t></is></c></row><row r="5"><c r="B5" t="inlineStr"><is><t>E</t></is></c><c r="C5" t="inlineStr"><is><t>a1_role</t></is></c><c r="H5" t="inlineStr"><is><t>من التطبيق</t></is></c></row><row r="6"><c r="B6" t="inlineStr"><is><t>AQ</t></is></c><c r="C6" t="inlineStr"><is><t>avg_b1</t></is></c><c r="H6" t="inlineStr"><is><t>تلقائي</t></is></c></row></sheetData></worksheet>`
  );
  baseZip.file(
    'xl/worksheets/sheet8.xml',
    '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>A1</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>قابلة ممارسة</t></is></c></row></sheetData></worksheet>'
  );

  const buf = await baseZip.generateAsync({ type: 'arraybuffer' });
  const sample = generateSampleResponses(3);
  const res = await exportResponsesToExcelTemplate(sample, {
    customTemplateBuffer: buf,
  });

  assert.equal(res.inspection.chartCount, 8);
  assert.equal(res.inspection.sheetNames.length, 8);

  const outZip = await JSZip.loadAsync(await res.blob.arrayBuffer());
  // All 8 charts & drawings untouched
  for (let c = 1; c <= 8; c += 1) {
    assert.equal(
      await outZip.file(`xl/charts/chart${c}.xml`)!.async('string'),
      `<c:chartSpace id="${c}"/>`
    );
  }
  assert.equal(
    await outZip.file('xl/drawings/drawing1.xml')!.async('string'),
    '<xdr:wsDr id="stats-6-charts"/>'
  );

  const outDataXml = await outZip.file('xl/worksheets/sheet2.xml')!.async('string');
  // Original D6 & AQ6 formulas untouched
  assert.ok(outDataXml.includes('اقرأني!$C$22="نعم"'));
  assert.ok(outDataXml.includes('<c r="AQ6" s="13"><f>'));
  // Self-closing <row r="7"/> properly expanded without stray "/>"
  assert.ok(!outDataXml.includes('<row r="7"/>'));
  assert.ok(outDataXml.includes('<row r="7">'));
  assert.ok(outDataXml.includes('r="A7"') && outDataXml.includes('0002'));
  assert.ok(outDataXml.includes('r="A8"') && outDataXml.includes('0003'));
});

test('exportResponsesToCsv emits UTF-8 BOM and all 20 rows', async () => {
  const sample = generateSampleResponses(20);
  const { blob, filename } = exportResponsesToCsv(sample);
  assert.match(filename, /\.csv$/);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.equal(bytes[0], 0xef);
  assert.equal(bytes[1], 0xbb);
  assert.equal(bytes[2], 0xbf);
  const text = new TextDecoder().decode(bytes);
  const lines = text.trim().split('\n');
  assert.equal(lines.length, 21);
});
