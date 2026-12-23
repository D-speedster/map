/**
 * ساخت یک فایل xlsx راست‌چین با یک شیت، فقط داده و بدون سرستون. در مرورگر و Node کار می‌کند.
 * CSV جهت صفحه را نگه نمی‌دارد و اکسل آن را چپ‌چین باز می‌کند؛ برای همین خروجی xlsx است.
 */
const encoder = new TextEncoder();

function crc32(bytes) {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

// zip بدون فشرده‌سازی
function zip(files) {
  const chunks = [];
  const directory = [];
  let offset = 0;
  const record = (size, fields) => {
    const view = new DataView(new ArrayBuffer(size));
    for (const [at, value, bytes] of fields) {
      if (bytes === 4) view.setUint32(at, value, true);
      else view.setUint16(at, value, true);
    }
    return new Uint8Array(view.buffer);
  };
  for (const [path, text] of files) {
    const name = encoder.encode(path);
    const data = encoder.encode(text);
    const crc = crc32(data);
    // 0x21 یعنی ۱۹۸۰/۱/۱؛ تاریخ صفر در zip معتبر نیست
    const local = record(30, [[0, 0x04034b50, 4], [4, 20], [12, 0x21], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length]]);
    const central = record(46, [
      [0, 0x02014b50, 4], [4, 20], [6, 20], [14, 0x21], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length], [42, offset, 4],
    ]);
    chunks.push(local, name, data);
    directory.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0);
  const end = record(22, [[0, 0x06054b50, 4], [8, files.length], [10, files.length], [12, size, 4], [16, offset, 4]]);
  const all = [...chunks, ...directory, end];
  const out = new Uint8Array(offset + size + end.length);
  let at = 0;
  for (const part of all) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const escape = (value) => String(value)
  // نویسه‌های کنترلی در XML مجاز نیستند و فایل را خراب می‌کنند
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const columnName = (index) => (index >= 26 ? columnName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

export const XLSX_MIME = `${TYPE}.sheet`;

const side = (name) => `<${name} style="thin"><color rgb="FF000000"/></${name}>`;
const align = (horizontal) => `<alignment horizontal="${horizontal}" vertical="center" readingOrder="2"/>`;
const cellStyle = (font, fill, format, horizontal) =>
  `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align(horizontal)}</xf>`;
// شماره‌ی هر سبک، جای آن در cellXfs است
const CELL_STYLES = { text: 1, money: 2, number: 3, index: 4, total: 5 };
const STYLES = `${HEAD}<styleSheet xmlns="${MAIN}">`
  + '<fonts count="1"><font><sz val="11"/><name val="Tahoma"/></font></fonts>'
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFB6D7A8"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(side).join('')}<diagonal/></border></borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + `<cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${cellStyle(0, 0, 49, 'center')}${cellStyle(0, 0, 3, 'center')}${cellStyle(0, 0, 0, 'center')}${cellStyle(0, 2, 0, 'center')}${cellStyle(0, 0, 3, 'right')}</cellXfs>`
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

/** columns: [{ width, style }]؛ style یکی از CELL_STYLES. rows: آرایه‌ای از سطرها. عدد به شکل عدد و متن همیشه متن می‌ماند، پس صفر اول کد ملی نمی‌افتد. */
export function buildXlsx({ sheetName, columns, rows }) {
  const cell = (value, column, row) => {
    const ref = `${columnName(column)}${row}`;
    const style = CELL_STYLES[columns[column].style || 'text'];
    if (typeof value === 'number') return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
    if (value === '' || value == null) return `<c r="${ref}" s="${style}"/>`;
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
  };
  const range = `A1:${columnName(columns.length - 1)}${Math.max(1, rows.length)}`;

  const sheet = `${HEAD}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${range}"/>`
    + '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>'
    + `<cols>${columns.map(({ width }, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${rows.map((row, i) => `<row r="${i + 1}">${row.map((value, column) => cell(value, column, i + 1)).join('')}</row>`).join('')}</sheetData>`
    + '<pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/>'
    + `<ignoredErrors><ignoredError sqref="${range}" numberStoredAsText="1"/></ignoredErrors></worksheet>`;

  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets><sheet name="${escape(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ['xl/worksheets/sheet1.xml', sheet],
  ]);
}
