import test from "node:test";
import assert from "node:assert/strict";
import { getLandingPath } from "./landing-path";

const baseUser = {
  id: "user-1",
  fullName: "Usuario",
  email: "usuario@example.com",
  role: "USER" as const,
  isDesign: false,
  isExpedition: false,
  isProduction: false,
};

test("sends order managers to the customer orders screen", () => {
  assert.equal(getLandingPath({ ...baseUser, role: "ADMIN" }), "/pedidos");
  assert.equal(getLandingPath({ ...baseUser, isProduction: true }), "/pedidos");
  assert.equal(getLandingPath({ ...baseUser, email: "proveedores@promatesrl.com" }), "/pedidos");
  assert.equal(getLandingPath({ ...baseUser, email: "proveedores@promatexsrl.com" }), "/pedidos");
  assert.equal(getLandingPath({ ...baseUser, email: "produccion@promatexsrl.com", isDesign: true }), "/pedidos");
  assert.equal(getLandingPath({ ...baseUser, isDesign: true }), "/pedidos");
  assert.equal(getLandingPath({ ...baseUser, isExpedition: true }), "/pedidos");
  assert.equal(getLandingPath({
    ...baseUser,
    permissions: [{ sectorCode: null, action: "CREAR", isAllowed: true }],
  }), "/pedidos");
});

test("sends sector operators without order management to orders", () => {
  assert.equal(getLandingPath({
    ...baseUser,
    stageId: 3,
    permissions: [{ sectorCode: "CORTE", action: "INICIAR_ETAPA", isAllowed: true }],
  }), "/ordenes");
});
