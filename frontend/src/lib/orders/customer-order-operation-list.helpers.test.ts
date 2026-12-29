import test from "node:test";
import assert from "node:assert/strict";
import { groupCustomerOrderOperations, listCustomerOrderOperations } from "./customer-order-operation-list.helpers";
import { CustomerOrder } from "../api/customer-orders.api";

function orderWithOperations(): CustomerOrder {
  return {
    id: "order-1", internalCode: "PED-001", externalCode: null, status: "ACTIVO", trackingStatus: "A_TIEMPO",
    probableDispatchAt: null, notes: null, createdAt: "2026-12-28T10:00:00.000Z",
    client: { id: "client-1", businessName: "Cliente", taxId: "20-00000000-0", isActive: true }, createdBy: { id: "user-1", fullName: "Admin", email: "admin@example.com" },
    items: [{
      id: "item-1", requestedQuantity: 10, completedQuantity: 0, preparedQuantity: 0, status: "PENDIENTE", notes: null,
      article: { id: "article-1", code: "ART-1", name: "Camisa", isActive: true, decorationParts: [] }, designStatus: "FALTA_APROBACION", sizes: [],
      operations: [
        { id: "cut-1", createdAt: "2026-12-28T10:01:00.000Z", updatedAt: "2026-12-28T10:01:00.000Z", internalCode: "OC-001", operationType: "CORTE", status: "PENDIENTE", requestedQuantity: 10, completedQuantity: 0, loads: [] },
        { id: "work-1", createdAt: "2026-12-28T10:02:00.000Z", updatedAt: "2026-12-28T10:02:00.000Z", internalCode: "OT-001", operationType: "PROCESO", status: "PENDIENTE", requestedQuantity: 10, completedQuantity: 0, loads: [] },
        { id: "prep-1", createdAt: "2026-12-28T10:03:00.000Z", updatedAt: "2026-12-28T10:03:00.000Z", internalCode: "OP-001", operationType: "PREPARACION", status: "PENDIENTE", requestedQuantity: 10, completedQuantity: 0, loads: [] },
        { id: "cancelled-1", createdAt: "2026-12-28T10:04:00.000Z", updatedAt: "2026-12-28T10:04:00.000Z", internalCode: "OC-OLD", operationType: "CORTE", status: "CANCELADO", requestedQuantity: 10, completedQuantity: 0, loads: [] },
      ],
    }],
  };
}

test("flattens active operations and keeps their order and article context", () => {
  const operations = listCustomerOrderOperations([orderWithOperations()]);
  assert.deepEqual(operations.map((operation) => operation.internalCode), ["OC-001", "OT-001", "OP-001"]);
  assert.equal(operations[0]?.customerOrder.internalCode, "PED-001");
  assert.equal(operations[0]?.customerOrderItem.article.code, "ART-1");
});

test("groups active operations into the three independent lists", () => {
  const lists = groupCustomerOrderOperations([orderWithOperations()]);
  assert.deepEqual(Object.fromEntries(Object.entries(lists).map(([key, value]) => [key, value.map((operation) => operation.internalCode)])), {
    CORTE: ["OC-001"], PROCESO: ["OT-001"], PREPARACION: ["OP-001"],
  });
});
