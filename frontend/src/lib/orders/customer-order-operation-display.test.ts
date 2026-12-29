import test from "node:test";
import assert from "node:assert/strict";
import { getOperationSizeEntries, operationTypeLabel, operationStatusLabel } from "./customer-order-operation-display";

test("uses the cut quantities instead of the requested order quantities", () => {
  assert.deepEqual(getOperationSizeEntries({ details: { sizes: { S: "4", M: 14, L: 24 } } }, [{ label: "S", quantity: 10 }]), [{ label: "S", quantity: 4 }, { label: "M", quantity: 14 }, { label: "L", quantity: 24 }]);
});

test("falls back to the order curve when an old operation has no size detail", () => {
  const fallback = [{ label: "S", quantity: 10 }, { label: "M", quantity: 20 }];
  assert.deepEqual(getOperationSizeEntries({ details: null }, fallback), fallback);
});


test("labels a work order for its detail view", () => {
  assert.equal(operationTypeLabel("PROCESO"), "Orden de trabajo");
  assert.equal(operationStatusLabel({ operationType: "PROCESO", status: "PENDIENTE", requestedQuantity: 82, completedQuantity: 0 }), "Pendiente");
});
