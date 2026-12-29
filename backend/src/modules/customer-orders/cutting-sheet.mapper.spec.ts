import { mapCuttingSheet, type CuttingSheetInput } from './cutting-sheet.mapper';

describe('mapCuttingSheet', () => {
  it('maps the cut order data to the exact H.DE CORTE cells', () => {
    const input: CuttingSheetInput = {
      operationCode: 'OP-2026-000001',
      articleCode: 'PAN1080',
      articleDescription: 'PANTALON JOGGER CARGO DE HOMBRE',
      clientName: 'YPF BLACK PLAYA',
      orderCode: 'PED-2026-000010',
      color: 'NEGRO',
      observations: 'PESPUNTES Y ATRAQUES EN COLOR FRANCIA',
      embroidery: { enabled: true, color: 'BLANCO', clarification: 'Pecho' },
      printing: { enabled: false, color: '', clarification: '' },
      neckAndCuffs: { enabled: true, color: 'NEGRO', clarification: 'Mismo tono' },
      mainFabric: 'GRAFA 8ONZ (GOZAL)',
      complementaryFabrics: [{ name: 'LIENZO', usage: 'Forro' }],
      sizes: { '36': 4, '38': 10, '40': 16 },
      total: 30,
    };

    expect(mapCuttingSheet(input)).toEqual(expect.objectContaining({
      B2: 'PAN1080', AE2: 'OP-2026-000001', B3: 'YPF BLACK PLAYA', M3: 'PED-2026-000010',
      B4: 'PANTALON JOGGER CARGO DE HOMBRE', B5: 'NEGRO',
      B8: 'PESPUNTES Y ATRAQUES EN COLOR FRANCIA', M5: 'GRAFA 8ONZ (GOZAL)', B10: 'LIENZO',
      B6: 'SI', D6: 'NO', F6: 'X', B7: 'NO', D7: 'SI', C7: 'X',
      B9: 'SI', D9: 'NO', F9: 'X', AC15: 30,
    }));
    expect(mapCuttingSheet(input).sizeCells).toEqual({ 'J15': 4, 'L15': 10, 'M15': 16 });
    expect(mapCuttingSheet(input).sizeHeaders).toEqual({ 'J14': '36', 'L14': '38', 'M14': '40' });
    expect(mapCuttingSheet(input).fabricRows).toEqual([
      { name: 'GRAFA 8ONZ (GOZAL)', usage: 'Tela principal' },
      { name: 'LIENZO', usage: 'Forro' },
    ]);
  });
});
