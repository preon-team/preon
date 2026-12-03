import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import { parseOffice } from '../src/office-parser.mjs';

// Minimal stored ZIP fixtures, generated in memory; no real employee files.
function zip(entries) {
  const local = []; const central = []; let offset = 0;
  for (const [name, value] of Object.entries(entries)) {
    const filename = Buffer.from(name); const data = Buffer.from(value); const crc = crc32(data);
    const header = Buffer.alloc(30); header.writeUInt32LE(0x04034b50, 0); header.writeUInt16LE(20, 4); header.writeUInt32LE(crc, 14); header.writeUInt32LE(data.length, 18); header.writeUInt32LE(data.length, 22); header.writeUInt16LE(filename.length, 26);
    local.push(header, filename, data);
    const index = Buffer.alloc(46); index.writeUInt32LE(0x02014b50); index.writeUInt16LE(20, 4); index.writeUInt16LE(20, 6); index.writeUInt32LE(crc, 16); index.writeUInt32LE(data.length, 20); index.writeUInt32LE(data.length, 24); index.writeUInt16LE(filename.length, 28); index.writeUInt32LE(offset, 42); central.push(index, filename);
    offset += header.length + filename.length + data.length;
  }
  const directory = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(Object.keys(entries).length, 8); end.writeUInt16LE(Object.keys(entries).length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, directory, end]);
}
test('DOCX directly reads Korean saved paragraphs and table cells', async () => {
  const file = zip({ 'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>최종 보고</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>시행일: 11월 27일</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>' });
  const result = await parseOffice(file, '보고서.docx'); assert.match(result.text, /최종 보고/); assert.match(result.text, /시행일/); assert.equal(result.metadata.paragraphs.length, 2);
});
test('XLSX preserves sheet/range, formula versus cache and flags missing cached value', async () => {
  const file = zip({
    'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="예산" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row><c r="A1"><v>100</v></c><c r="B1"><f>A1*2</f><v>200</v></c><c r="C1"><f>A1+B1</f></c></row></sheetData></worksheet>'
  });
  const result = await parseOffice(file, '예산.xlsx'); assert.match(result.text, /예산!B1/); assert.equal(result.metadata.sheets[0].cells[1].formula, 'A1*2'); assert.equal(result.metadata.sheets[0].cells[1].value, '200'); assert.equal(result.metadata.needsRecalculation, true);
});
test('unsafe XML and unsupported file formats are held without executing content', async () => {
  const file = zip({ 'word/document.xml': '<!DOCTYPE x [<!ENTITY y SYSTEM "file:///secret">]><x/>' });
  await assert.rejects(parseOffice(file, 'bad.docx'), /XML/); await assert.rejects(parseOffice(Buffer.from('x'), 'old.xls'), /DOCX/);
});
