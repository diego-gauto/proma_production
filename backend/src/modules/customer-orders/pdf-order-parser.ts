export type ParsedPdfOrderItem = {
  articleCode: string;
  description: string;
  color: string | null;
  sizes: Record<string, number>;
  requestedQuantity: number;
};

export type ParsedPdfOrder = {
  externalCode: string;
  orderDate: string;
  deliveryDate: string | null;
  clientBusinessName: string;
  items: ParsedPdfOrderItem[];
};

const MONTHS: Record<string, string> = {
  enero: '01', febrero: '02', marzo: '03', abril: '04', mayo: '05', junio: '06',
  julio: '07', agosto: '08', septiembre: '09', octubre: '10', noviembre: '11', diciembre: '12',
};

function tokensWithPositions(line: string): { value: string; position: number }[] {
  return [...line.matchAll(/\S+/g)].map((match) => ({ value: match[0], position: match.index ?? 0 }));
}

function parseDate(value: string, kind: 'pedido' | 'entrega'): string {
  const match = value.match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+del\s+(\d{4})/i);
  if (!match) throw new Error('No se encontró la fecha de ' + kind + ' en el PDF.');
  const month = MONTHS[match[2].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()];
  if (!month) throw new Error('Mes no reconocido en la fecha: ' + match[2]);
  return match[3] + '-' + month + '-' + match[1].padStart(2, '0');
}

function parseProductLine(line: string): { articleCode: string; description: string; color: string | null } | null {
  const match = line.match(/^([A-Z0-9][A-Z0-9_-]*)\s{2,}(.+?)\s{2,}([A-ZÁÉÍÓÚÑ0-9][A-ZÁÉÍÓÚÑ0-9 /-]*)\s*$/);
  if (!match) return null;
  const description = match[2].trim();
  const color = match[3].trim();
  const sizeOnly = /^(?:\d{2}|XS|S|M|L|XL|[2-9]XL|ST)(?:\s+(?:\d{2}|XS|S|M|L|XL|[2-9]XL|ST))*$/i;
  if (!description || /^\d/.test(description) || sizeOnly.test(description + (color ? ' ' + color : ''))) return null;
  return { articleCode: match[1], description, color: color || null };
}

function parseSizes(header: string, quantities: string): { sizes: Record<string, number>; total: number } {
  const sizeTokens = tokensWithPositions(header);
  if (!sizeTokens.length) throw new Error('No se encontraron talles en la línea: ' + header.trim());
  const quantityTokens = tokensWithPositions(quantities).filter((token) => /^\d+$/.test(token.value));
  const sizes: Record<string, number> = Object.fromEntries(sizeTokens.map((token) => [token.value, 0]));
  for (const token of quantityTokens) {
    const size = sizeTokens.reduce((closest, candidate) =>
      Math.abs(candidate.position - token.position) < Math.abs(closest.position - token.position) ? candidate : closest,
    );
    if (Math.abs(size.position - token.position) <= 5) sizes[size.value] = Number(token.value);
  }
  const total = Object.values(sizes).reduce((sum, quantity) => sum + quantity, 0);
  return { sizes, total };
}

export function parsePdfOrderText(text: string): ParsedPdfOrder {
  const lines = text.replace(/\r/g, '').split('\n');
  const code = text.match(/(?:Pedido|Presupuesto)\s+N[º°o]:\s*([^\n]+)/i)?.[1]?.trim();
  const rawDate = text.match(/Fecha:\s*([^\n]+)/i)?.[1]?.trim();
  const rawDeliveryDate = text.match(/^\s*Entrega:\s*(\d{1,2}\s+de\s+[a-záéíóú]+\s+del\s+\d{4})\s*$/im)?.[1]?.trim();
  const client = text.match(/Razón\s+Social:\s*([^\n]+)/i)?.[1]?.trim();
  if (!code || !rawDate || !client) throw new Error('El PDF no contiene el encabezado esperado de pedido.');
  const items: ParsedPdfOrderItem[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const currentLine = lines[index].trimEnd();
    const product = parseProductLine(currentLine);
    if (product) {
      const header = lines[index + 1] ?? '';
      const quantities = lines[index + 2] ?? '';
      const parsed = parseSizes(header, quantities);
      if (!parsed.total) throw new Error('No se encontraron cantidades para el artículo ' + product.articleCode + '.');
      items.push({ ...product, sizes: parsed.sizes, requestedQuantity: parsed.total });
      continue;
    }

    const compactHeader = currentLine.match(/^([A-Z0-9][A-Z0-9_-]*)\s+(.+)$/);
    const headerTokens = compactHeader ? tokensWithPositions(compactHeader[2]).filter((token) => /^(?:\d{2}|XS|S|M|L|XL|[2-9]XL|ST)$/i.test(token.value)) : [];
    if (!compactHeader || headerTokens.length < 2) continue;

    const detailLine = lines[index + 1] ?? '';
    const detailMatch = detailLine.match(/^(.+?)\s{2,}(?=\d)/);
    if (!detailMatch) continue;
    const parsed = parseSizes(currentLine, detailLine);
    delete parsed.sizes[compactHeader[1]];
    if (!parsed.total) throw new Error('No se encontraron cantidades para el artículo ' + compactHeader[1] + '.');
    items.push({
      articleCode: compactHeader[1],
      description: detailMatch[1].trim(),
      color: lines[index + 2]?.trim() || null,
      sizes: parsed.sizes,
      requestedQuantity: parsed.total,
    });
    index += 2;
  }
  if (!items.length) throw new Error('No se encontraron productos en el PDF.');
  return { externalCode: code.replace(/\s+/g, ' ').trim(), orderDate: parseDate(rawDate, 'pedido'), deliveryDate: rawDeliveryDate ? parseDate(rawDeliveryDate, 'entrega') : null, clientBusinessName: client, items };
}
