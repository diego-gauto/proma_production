export type ImportedSizeQuantities = Record<string, number>;

export function serializeImportedItemNotes(color: string | null | undefined, sizes: ImportedSizeQuantities): string {
  const sizeLabels = Object.keys(sizes);
  return JSON.stringify({
    color: color || null,
    sizeLabels,
    sizes,
  });
}
