export type CutTrim = { enabled: boolean; color: string; clarification: string };

export type CutDetailsInput = {
  fabricId: string;
  fabricColor: string;
  complementaryFabrics: Array<{ fabricId: string; color: string; usage: string }>;
  sizes: Record<string, string>;
  trims: Record<string, CutTrim>;
  embroidery: { enabled: boolean; location: string };
  printing: { enabled: boolean; location: string };
};

export function buildCutDetails(input: CutDetailsInput) {
  return {
    fabricId: input.fabricId || null,
    fabricColor: input.fabricColor || null,
    complementaryFabrics: input.complementaryFabrics
      .filter((line) => line.fabricId)
      .map((line) => ({ fabricId: line.fabricId, color: line.color || null, usage: line.usage.trim() || null })),
    sizes: input.sizes,
    trims: input.trims,
    embroidery: input.embroidery.enabled
      ? { enabled: true, location: input.embroidery.location.trim() || null }
      : { enabled: false, location: null },
    printing: input.printing.enabled
      ? { enabled: true, location: input.printing.location.trim() || null }
      : { enabled: false, location: null },
  };
}
