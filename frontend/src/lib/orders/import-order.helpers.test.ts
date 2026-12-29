import test from "node:test";
import assert from "node:assert/strict";
import { serializeImportedItemNotes } from "./import-order.helpers";

test("serializes imported size quantities into the item notes", () => {
  assert.deepEqual(JSON.parse(serializeImportedItemNotes("GRIS", { S: 4, M: 12, L: 8 })), {
    color: "GRIS",
    sizeLabels: ["S", "M", "L"],
    sizes: { S: 4, M: 12, L: 8 },
  });
});
