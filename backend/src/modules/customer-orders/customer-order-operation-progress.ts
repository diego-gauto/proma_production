export type SectorProgressLoad = {
  sectorCode?: string | null;
  quantity: number;
};

export function sumSectorQuantities(loads: SectorProgressLoad[], sectorCode: string): number {
  return loads
    .filter((load) => (load.sectorCode ?? 'CORTE') === sectorCode)
    .reduce((total, load) => total + load.quantity, 0);
}
