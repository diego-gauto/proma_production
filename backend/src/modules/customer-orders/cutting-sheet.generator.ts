import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import JSZip = require('jszip');
import { CUTTING_SIZE_HEADER_CELLS, CUTTING_SIZE_QUANTITY_CELLS, mapCuttingSheet, type CuttingSheetInput, type CuttingSheetOption } from './cutting-sheet.mapper';

export type CuttingSheetTemplateData = CuttingSheetInput;

type CellValue = string | number;

export async function generateCuttingSheetWorkbook(input: CuttingSheetTemplateData): Promise<Buffer> {
  const mapped = mapCuttingSheet(input);
  let templatePath: string | undefined;
  try { templatePath = await resolveTemplatePath(); } catch { templatePath = undefined; }
  if (!templatePath) return createFallbackWorkbook(input, mapped);
  const zip = await JSZip.loadAsync((await readFile(templatePath)) as unknown as Parameters<typeof JSZip.loadAsync>[0]);
  const sheetPath = await resolveCuttingSheetPath(zip);
  const sheetFile = zip.file(sheetPath);
  if (!sheetFile) throw new Error('La plantilla no contiene la hoja H.DE CORTE');
  let sheetXml = await sheetFile.async('string');
  const scalarCells: Array<[string, CellValue]> = [
    ['B2', mapped.B2], ['AE2', mapped.AE2], ['B3', mapped.B3], ['M3', mapped.M3], ['B4', mapped.B4], ['B5', mapped.B5],
    ['M5', mapped.M5], ['B6', mapped.B6], ['D6', mapped.D6], ['F6', mapped.F6], ['B7', mapped.B7],
    ['C7', mapped.C7], ['D7', mapped.D7], ['B8', mapped.B8], ['B9', mapped.B9], ['D9', mapped.D9],
    ['F9', mapped.F9], ['B10', mapped.B10], ['AC15', mapped.AC15], ['E14', ''],
  ];
  for (const [cell, value] of scalarCells) sheetXml = setCellValue(sheetXml, cell, value);
  for (const cell of CUTTING_SIZE_HEADER_CELLS) sheetXml = setCellValue(sheetXml, cell, mapped.sizeHeaders[cell] ?? '');
  for (const cell of CUTTING_SIZE_QUANTITY_CELLS) sheetXml = setCellValue(sheetXml, cell, mapped.sizeCells[cell] ?? 0);

  const fabricCells = ['C11', 'N11', 'Y11'];
  mapped.fabricRows.slice(1, 4).forEach((fabric, index) => {
    const cell = fabricCells[index];
    if (cell) sheetXml = setCellValue(sheetXml, cell, fabric.usage ? `${fabric.name} — ${fabric.usage}` : fabric.name);
  });
  sheetXml = setCellValue(sheetXml, 'K6', optionDetail(input.embroidery));
  sheetXml = setCellValue(sheetXml, 'K7', optionDetail(input.printing));
  sheetXml = setCellValue(sheetXml, 'K9', optionDetail(input.neckAndCuffs));
  zip.file(sheetPath, sheetXml);
  return Buffer.from(await zip.generateAsync({ type: 'nodebuffer' }));
}

async function createFallbackWorkbook(input: CuttingSheetTemplateData, mapped: ReturnType<typeof mapCuttingSheet>): Promise<Buffer> {
  const cells = new Map<string, CellValue>([
    ['A1', 'ORDEN DE CORTE'], ['B2', mapped.B2], ['C2', mapped.AE2], ['B3', mapped.B3], ['C3', mapped.M3],
    ['B4', mapped.B4], ['B5', mapped.B5], ['B6', `Bordado: ${optionDetail(input.embroidery)}`],
    ['B7', `Estampado: ${optionDetail(input.printing)}`], ['B8', mapped.B8],
    ['B9', `Cuello y puño: ${optionDetail(input.neckAndCuffs)}`], ['B10', `Tela principal: ${mapped.M5}`],
    ['B11', `Tela complementaria: ${input.complementaryFabrics.map((fabric) => `${fabric.name} (${fabric.usage})`).join(' | ')}`],
    ['B12', `Talles: ${Object.entries(input.sizes).map(([size, quantity]) => `${size}: ${quantity}`).join(' | ')}`],
    ['B13', `Total: ${input.total}`],
  ]);
  for (const [cell, value] of Object.entries(mapped.sizeHeaders)) cells.set(cell, value);
  for (const [cell, value] of Object.entries(mapped.sizeCells)) cells.set(cell, value);
  const rows = new Map<number, string[]>();
  for (const [reference, value] of cells) {
    const row = Number(reference.match(/\d+$/)?.[0] ?? 1);
    const xml = `<c r="${reference}"${typeof value === 'number' ? '' : ' t="inlineStr"'}>${typeof value === 'number' ? `<v>${value}</v>` : `<is><t xml:space="preserve">${escapeXml(String(value))}</t></is>`}</c>`;
    rows.set(row, [...(rows.get(row) ?? []), xml]);
  }
  const sheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${[...rows.entries()].sort(([a], [b]) => a - b).map(([row, values]) => `<row r="${row}">${values.join('')}</row>`).join('')}</sheetData></worksheet>`;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="H.DE CORTE" sheetId="1" r:id="rId1"/></sheets></workbook>');
  zip.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
  zip.file('xl/worksheets/sheet1.xml', sheet);
  return Buffer.from(await zip.generateAsync({ type: 'nodebuffer' }));
}

async function resolveTemplatePath(): Promise<string> {
  const candidates = [
    join(__dirname, '../../../assets/templates/orden-corte.xlsx'),
    join(__dirname, '../../../../assets/templates/orden-corte.xlsx'),
  ];
  for (const candidate of candidates) {
    try { await access(candidate); return candidate; } catch { /* probar la ruta del otro entorno */ }
  }
  throw new Error('No se encontró la plantilla orden-corte.xlsx');
}

async function resolveCuttingSheetPath(zip: JSZip): Promise<string> {
  const workbookXml = await requiredZipFile(zip, 'xl/workbook.xml');
  const relationshipsXml = await requiredZipFile(zip, 'xl/_rels/workbook.xml.rels');
  const sheetTag = workbookXml.match(/<sheet\b[^>]*name="H\.DE CORTE"[^>]*>/)?.[0];
  const relationshipId = sheetTag?.match(/r:id="([^"]+)"/)?.[1];
  const target = relationshipId ? relationshipsXml.match(new RegExp(`<Relationship\\b[^>]*Id="${relationshipId}"[^>]*Target="([^"]+)"[^>]*/>`))?.[1] : undefined;
  if (!target) throw new Error('No se pudo resolver la hoja H.DE CORTE de la plantilla');
  return target.startsWith('xl/') ? target : `xl/${target}`;
}

async function requiredZipFile(zip: JSZip, path: string): Promise<string> {
  const file = zip.file(path);
  if (!file) throw new Error(`Falta ${path} en la plantilla`);
  return file.async('string');
}

function setCellValue(xml: string, reference: string, value: CellValue): string {
  const rowNumber = reference.match(/\d+$/)?.[0];
  if (!rowNumber) throw new Error(`Celda inválida: ${reference}`);
  const rowPattern = new RegExp(`<row\\b[^>]*\\br="${rowNumber}"[^>]*>[\\s\\S]*?<\\/row>`);
  const rowMatch = xml.match(rowPattern);
  if (!rowMatch) throw new Error(`No se encontró la fila ${rowNumber} en la plantilla`);
  const rowXml = rowMatch[0];
  const cellStart = rowXml.indexOf(`<c r="${reference}"`);
  if (cellStart < 0) throw new Error(`No se encontró la celda ${reference} en la plantilla`);
  const remaining = rowXml.slice(cellStart);
  const selfClosingEnd = remaining.indexOf('/>');
  const fullCellEnd = remaining.indexOf('</c>');
  const end = selfClosingEnd >= 0 && (fullCellEnd < 0 || selfClosingEnd < fullCellEnd) ? selfClosingEnd + 2 : fullCellEnd + 4;
  if (end <= 0) throw new Error(`Celda inválida: ${reference}`);
  const cellXml = remaining.slice(0, end);
  const openingTag = cellXml.slice(0, cellXml.indexOf('>') + 1).replace(/\/>$/, '>');
  if (!openingTag) throw new Error(`Celda inválida: ${reference}`);
  const attributes = openingTag.replace(/\s+t="[^"]*"/g, '');
  const content = typeof value === 'number' ? `<v>${value}</v>` : `<is><t xml:space="preserve">${escapeXml(value)}</t></is>`;
  const type = typeof value === 'number' ? '' : ' t="inlineStr"';
  const replacement = `${attributes.replace(/>$/, `${type}>`)}${content}</c>`;
  return xml.replace(rowMatch[0], rowXml.replace(cellXml, replacement));
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function optionDetail(option: CuttingSheetOption): string {
  if (!option.enabled) return '';
  return [option.color, option.location ?? option.clarification].filter(Boolean).join(' · ');
}

export function cuttingSheetFilename(orderCode: string, operationCode: string): string {
  return `orden-corte-${orderCode}-${operationCode}.xlsx`.replace(/[^a-zA-Z0-9_.-]+/g, '-');
}
