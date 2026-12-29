import test from "node:test";
import assert from "node:assert/strict";
import { buildCutDetails } from "./cut-order-details";

test("serializes every cut option with trim color and decoration location", () => {
  const details = buildCutDetails({
    fabricId: "fabric-1",
    fabricColor: "Azul",
    complementaryFabrics: [{ fabricId: "fabric-2", color: "Blanco", usage: "Rib" }],
    sizes: { M: "12", L: "3" },
    trims: {
      morley: { enabled: true, color: "Negro", clarification: "Puño" },
      rib: { enabled: true, color: "Gris", clarification: "Cuello" },
      cuello: { enabled: true, color: "Azul", clarification: "Cuello" },
      puño: { enabled: true, color: "Azul", clarification: "Puño" },
    },
    embroidery: { enabled: true, location: "Pecho" },
    printing: { enabled: true, location: "Espalda" },
  });

  assert.deepEqual(details.embroidery, { enabled: true, location: "Pecho" });
  assert.deepEqual(details.printing, { enabled: true, location: "Espalda" });
  assert.equal((details.embroidery as Record<string, unknown>).color, undefined);
  assert.equal((details.printing as Record<string, unknown>).clarification, undefined);
  assert.equal(details.trims?.morley?.color, "Negro");
  assert.equal(details.trims?.puño?.clarification, "Puño");
});
