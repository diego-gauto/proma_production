import { parsePdfOrderText } from './pdf-order-parser';

describe('parsePdfOrderText', () => {
  it('extracts header and mixed size curves from the real budget layout', () => {
    const text = [
      'Presupuesto Nº: 300 / 1',
      'Fecha: 20 de noviembre del 2026',
      'Razón Social: Transporte J.c. Morrison Sa',
      '',
      'BOT6000         BOTIN OZONO PLUS PUNTERA ACERO              NEGRO',
      ' 36       37   38      39     40   41     42    43    44      45      46     47',
      '               2        2     2     9      6     5     4      4                          34',
      '',
      'GOR3040         GORRA 6 GAJOS GABARDINA                     NEGRA',
      ' ST',
      ' 100                                                                                    100',
    ].join('\n');

    expect(parsePdfOrderText(text)).toEqual({
      externalCode: '300 / 1',
      orderDate: '2026-11-20',
      deliveryDate: null,
      clientBusinessName: 'Transporte J.c. Morrison Sa',
      items: [
        {
          articleCode: 'BOT6000',
          description: 'BOTIN OZONO PLUS PUNTERA ACERO',
          color: 'NEGRO',
          requestedQuantity: 34,
          sizes: { '36': 0, '37': 0, '38': 2, '39': 2, '40': 2, '41': 9, '42': 6, '43': 5, '44': 4, '45': 4, '46': 0, '47': 0 },
        },
        { articleCode: 'GOR3040', description: 'GORRA 6 GAJOS GABARDINA', color: 'NEGRA', requestedQuantity: 100, sizes: { ST: 100 } },
      ],
    });
  });

  it('extracts the complete pedido number and delivery date from the real order layout', () => {
    const text = [
      'Pedido Nº: 00001-00000141',
      'Fecha: 26 de noviembre del 2026',
      'Entrega: 02 de diciembre del 2026',
      'Razón Social: Topo Gas Sa',
      '',
      'CHO4800                                   XS   S   M   L    XL   2XL   3XL   4XL   5XL',
      'CHOMBA MANGA CORTA                             8   8   12   16',
      'GRIS',
    ].join('\n');

    const parsed = parsePdfOrderText(text);

    expect(parsed.externalCode).toBe('00001-00000141');
    expect(parsed.orderDate).toBe('2026-11-26');
    expect(parsed.deliveryDate).toBe('2026-12-02');
  });

  it('leaves delivery date empty when the PDF does not include one', () => {
    const text = [
      'Pedido Nº: 00001-00000141',
      'Fecha: 26 de noviembre del 2026',
      'Razón Social: Topo Gas Sa',
      '',
      'CHO4800                                   XS   S   M   L',
      'CHOMBA MANGA CORTA                             8   8   12   16',
      'GRIS',
    ].join('\n');

    expect(parsePdfOrderText(text).deliveryDate).toBeNull();
  });

});
