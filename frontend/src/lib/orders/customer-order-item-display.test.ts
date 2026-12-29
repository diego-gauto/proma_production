import test from "node:test";
import assert from "node:assert/strict";
import { getCustomerOrderItemApprovalDisplay, getCustomerOrderItemStatus } from "./customer-order-item-display";

test("keeps product approval on the article and tizada on the cut order", () => {
  const display = getCustomerOrderItemApprovalDisplay({
    designStatus: "ESPERANDO_TIZADA",
    embroideryApprovalStatus: "PENDIENTE",
    printingApprovalStatus: "NO_APLICA",
    operations: [{ details: { embroidery: true, printing: false } }],
  });

  assert.deepEqual(display, {
    articleStatus: "Artículo aprobado",
    articleApproved: true,
    pendingMessages: ["Falta aprobar Bordado"],
    decorationMessages: [{ text: "Falta aprobar Bordado", approved: false }],
  });
});

test("shows product approval pending without confusing it with an operation state", () => {
  assert.deepEqual(getCustomerOrderItemApprovalDisplay({ designStatus: "FALTA_APROBACION", embroideryApprovalStatus: "NO_APLICA", printingApprovalStatus: "NO_APLICA", operations: [] }), {
    articleStatus: "Falta aprobar Producto",
    articleApproved: false,
    pendingMessages: ["Falta aprobar Bordado", "Falta aprobar Estampado"],
    decorationMessages: [
      { text: "Falta aprobar Bordado", approved: false },
      { text: "Falta aprobar Estampado", approved: false },
    ],
  });
});

test("keeps approved decoration visible after approval", () => {
  assert.deepEqual(getCustomerOrderItemApprovalDisplay({
    designStatus: "ESPERANDO_TIZADA",
    embroideryApprovalStatus: "APROBADO",
    printingApprovalStatus: "PENDIENTE",
  }), {
    articleStatus: "Artículo aprobado",
    articleApproved: true,
    pendingMessages: ["Falta aprobar Estampado"],
    decorationMessages: [
      { text: "Bordado aprobado", approved: true },
      { text: "Falta aprobar Estampado", approved: false },
    ],
  });
});

test("shows the preparation stage instead of replacing it with product approval", () => {
  const display = getCustomerOrderItemStatus({
    designStatus: "EN_EXPEDICION",
    embroideryApprovalStatus: "NO_APLICA",
    printingApprovalStatus: "NO_APLICA",
  }, { operationType: "PREPARACION", status: "PENDIENTE" });

  assert.equal(display.articleStatus, "En preparación");
  assert.equal(display.articleApproved, true);
});
