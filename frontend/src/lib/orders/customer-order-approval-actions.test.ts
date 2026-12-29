import test from "node:test";
import assert from "node:assert/strict";
import { getCustomerOrderApprovalActions, getPendingDesignApprovalMessages, type CustomerOrderApprovalActionInput } from "./customer-order-approval-actions";

test("offers the three approvals before Production creates an operation", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({ designStatus: "FALTA_APROBACION", operations: [] }), ["PRODUCTO", "BORDADO", "ESTAMPADO"]);
});

test("does not let default NO_APLICA values hide approvals before an operation exists", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({
    designStatus: "FALTA_APROBACION",
    embroideryApprovalStatus: "NO_APLICA",
    printingApprovalStatus: "NO_APLICA",
    operations: [],
  }), ["PRODUCTO", "BORDADO", "ESTAMPADO"]);
});

test("offers product approval for a cut that Production created before Design approval", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({
    designStatus: "CORTE_SIN_APROBAR",
    operations: [{ details: { embroidery: { enabled: true }, printing: { enabled: true } } }],
  }), ["PRODUCTO", "BORDADO", "ESTAMPADO"]);
});

test("hides decoration approvals when Production says the operation does not require them", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({
    designStatus: "FALTA_APROBACION",
    operations: [{ details: { embroidery: { enabled: false }, printing: { enabled: false } } }],
  }), ["PRODUCTO"]);
});

test("keeps decoration approvals visible after one was approved", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({
    designStatus: "ESPERANDO_TIZADA",
    embroideryApprovalStatus: "APROBADO",
    printingApprovalStatus: "PENDIENTE",
    operations: [{ details: { embroidery: true, printing: true } }],
  }), ["ESTAMPADO"]);
});

test("hides only the decoration explicitly disabled by Production", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({
    designStatus: "CORTE_SIN_APROBAR",
    operations: [{ details: { embroidery: { enabled: false }, printing: { enabled: true } } }],
  }), ["PRODUCTO", "ESTAMPADO"]);
});

test("keeps a decoration visible when Production did not specify it", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({
    designStatus: "CORTE_SIN_APROBAR",
    operations: [{ details: { embroidery: { enabled: true } } }],
  }), ["PRODUCTO", "BORDADO", "ESTAMPADO"]);
});


test("shows the approved product and only the pending decoration approval", () => {
  const item: CustomerOrderApprovalActionInput = {
    designStatus: "APROBADO",
    embroideryApprovalStatus: "APROBADO",
    printingApprovalStatus: "PENDIENTE",
    operations: [{ details: { embroidery: true, printing: true } }],
  };
  assert.deepEqual(getCustomerOrderApprovalActions(item), ["ESTAMPADO"]);
  assert.deepEqual(getPendingDesignApprovalMessages(item), ["Falta aprobar Estampado"]);
});

test("hides decoration approvals for a preparation-only operation", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({ designStatus: "FALTA_APROBACION", operations: [{ operationType: "PREPARACION", details: {} }] }), ["PRODUCTO"]);
});

test("removes the disabled decoration from pending messages", () => {
  const item: CustomerOrderApprovalActionInput = {
    designStatus: "CORTE_SIN_APROBAR",
    embroideryApprovalStatus: "PENDIENTE",
    printingApprovalStatus: "PENDIENTE",
    operations: [{ details: { embroidery: { enabled: false }, printing: { enabled: true } } }],
  };
  assert.deepEqual(getPendingDesignApprovalMessages(item), ["Falta aprobar Estampado"]);
});

test("does not offer an approval marked as not applicable", () => {
  assert.deepEqual(getCustomerOrderApprovalActions({
    designStatus: "APROBADO",
    embroideryApprovalStatus: "PENDIENTE",
    printingApprovalStatus: "NO_APLICA",
    operations: [{ details: { embroidery: true, printing: false } }],
  }), ["BORDADO"]);
});
