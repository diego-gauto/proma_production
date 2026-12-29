export type CuttingSheetOption = {
  enabled: boolean;
  color?: string;
  clarification: string;
  location?: string;
};

export type CuttingSheetInput = {
  operationCode: string;
  articleCode: string;
  articleDescription: string;
  clientName: string;
  orderCode: string;
  color: string;
  observations: string;
  embroidery: CuttingSheetOption;
  printing: CuttingSheetOption;
  neckAndCuffs: CuttingSheetOption;
  mainFabric: string;
  complementaryFabrics: Array<{ name: string; usage: string }>;
  sizes: Record<string, number>;
  total: number;
};

export const CUTTING_SIZE_CELLS: Record<string, string> = {
  '36': 'J15', '38': 'L15', '40': 'M15', '42': 'O15', '44': 'P15',
  '46': 'R15', '48': 'T15', '50': 'V15', '52': 'W15', '54': 'X15',
  '56': 'Y15', '58': 'Z15',
};

export const CUTTING_SIZE_HEADER_CELLS = ['J14', 'L14', 'M14', 'O14', 'P14', 'R14', 'T14', 'V14', 'W14', 'X14', 'Y14', 'Z14'];
export const CUTTING_SIZE_QUANTITY_CELLS = CUTTING_SIZE_HEADER_CELLS.map((cell) => cell.replace('14', '15'));

export type CuttingSheetMap = {
  B2: string;
  AE2: string;
  B3: string;
  M3: string;
  B4: string;
  B5: string;
  M5: string;
  B6: string;
  D6: string;
  F6: string;
  B7: string;
  C7: string;
  D7: string;
  B8: string;
  B9: string;
  D9: string;
  F9: string;
  B10: string;
  AC15: number;
  sizeCells: Record<string, number>;
  sizeHeaders: Record<string, string>;
  fabricRows: Array<{ name: string; usage: string }>;
};

function yesNoMarker(enabled: boolean): { yes: string; no: string; marker: string } {
  return enabled ? { yes: 'SI', no: 'NO', marker: 'X' } : { yes: 'NO', no: 'SI', marker: 'X' };
}

export function mapCuttingSheet(input: CuttingSheetInput): CuttingSheetMap {
  const embroidery = yesNoMarker(input.embroidery.enabled);
  const printing = yesNoMarker(input.printing.enabled);
  const neckAndCuffs = yesNoMarker(input.neckAndCuffs.enabled);
  const sizeCells: Record<string, number> = {};
  const sizeHeaders: Record<string, string> = {};
  let sequentialIndex = 0;
  for (const [label, quantity] of Object.entries(input.sizes)) {
    const quantityCell = CUTTING_SIZE_CELLS[label] ?? CUTTING_SIZE_QUANTITY_CELLS[sequentialIndex];
    const headerCell = quantityCell?.replace('15', '14');
    if (quantityCell && headerCell) {
      sizeCells[quantityCell] = quantity;
      sizeHeaders[headerCell] = label;
      sequentialIndex += 1;
    }
  }

  return {
    B2: input.articleCode,
    AE2: input.operationCode,
    B3: input.clientName,
    M3: input.orderCode,
    B4: input.articleDescription,
    B5: input.color,
    M5: input.mainFabric,
    B6: embroidery.yes,
    D6: embroidery.no,
    F6: embroidery.marker,
    B7: printing.yes,
    C7: printing.marker,
    D7: printing.no,
    B8: input.observations,
    B9: neckAndCuffs.yes,
    D9: neckAndCuffs.no,
    F9: neckAndCuffs.marker,
    B10: input.complementaryFabrics[0]?.name ?? '',
    AC15: input.total,
    sizeCells,
    sizeHeaders,
    fabricRows: [
      { name: input.mainFabric, usage: 'Tela principal' },
      ...input.complementaryFabrics,
    ],
  };
}
