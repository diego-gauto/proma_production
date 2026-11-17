# Pedidos y órdenes operativas Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Agregar el nivel de Pedido, sus ítems independientes y la generación manual de órdenes operativas de corte, proceso y preparación.

**Architecture:** Se conserva el modelo vigente de órdenes de corte y partes. Se agregan `CustomerOrder` y `CustomerOrderItem`; las órdenes actuales se vinculan a un ítem mediante una FK nullable durante la transición. La cantidad solicitada vive en el ítem, mientras que las cantidades ejecutadas viven en las órdenes y sus cargas.

**Tech Stack:** NestJS, TypeORM, PostgreSQL, Next.js App Router, TypeScript estricto, CSS Modules, Jest y e2e con Supertest.

---

### Task 1: Contrato de dominio y estados de pedido

**Files:**
- Create: `backend/src/modules/customer-orders/entities/customer-order.enums.ts`
- Create: `backend/src/modules/customer-orders/domain/customer-order-item-status.ts`
- Test: `backend/src/modules/customer-orders/domain/customer-order-item-status.spec.ts`

**Steps:**
1. Escribir tests fallidos para estados derivados: pendiente sin ejecución, en ejecución, parcial, listo cuando el total finalizado alcanza la cantidad solicitada, y compra con cargas parciales.
2. Ejecutar `pnpm --dir backend exec jest src/modules/customer-orders/domain/customer-order-item-status.spec.ts --runInBand` y verificar fallo por módulo inexistente.
3. Implementar enums y función pura mínima, sin acceso a TypeORM.
4. Ejecutar el test puntual y luego `pnpm --dir backend run test`.
5. Commit: `feat: define customer order item lifecycle`.

### Task 2: Entidades de Pedido e Ítem

**Files:**
- Create: `backend/src/modules/customer-orders/entities/customer-order.entity.ts`
- Create: `backend/src/modules/customer-orders/entities/customer-order-item.entity.ts`
- Create: `backend/src/modules/customer-orders/customer-orders.module.ts`
- Modify: `backend/src/app.module.ts`
- Test: `backend/src/modules/customer-orders/customer-orders.module.spec.ts`

**Steps:**
1. Escribir test de metadata y relaciones principales.
2. Verificar fallo.
3. Implementar entidades con cliente, usuario creador y artículo; cantidades y fechas; timestamps explícitos.
4. Verificar build y tests.
5. Commit.

### Task 3: Migración de pedidos e ítems

**Files:**
- Create: `backend/src/database/migrations/<timestamp>-CreateCustomerOrders.ts`
- Modify: `backend/src/database/data-source.ts`
- Test: `backend/src/database/customer-orders-migration.spec.ts`

**Steps:**
1. Escribir test contra esquema temporal para tablas, enums, FKs e índices.
2. Ejecutar y confirmar fallo.
3. Implementar `up()` y `down()` completos.
4. Ejecutar `migration:run`, `migration:revert` y `migration:run` sobre la base local.
5. Commit.

### Task 4: Órdenes operativas y cargas de preparación

**Files:**
- Create: `backend/src/modules/customer-orders/entities/operational-order.entity.ts`
- Create: `backend/src/modules/customer-orders/entities/operational-order-load.entity.ts`
- Modify: `backend/src/modules/orders/entities/order.entity.ts`
- Modify: `backend/src/modules/orders/orders.service.ts`
- Create: migration descriptiva para FKs y cargas.
- Test: unit/e2e de varias órdenes por ítem y cargas parciales.

**Steps:**
1. Escribir tests para no modificar una orden iniciada y crear una nueva orden ante aumento.
2. Confirmar fallo.
3. Implementar el mínimo dominio y persistencia.
4. Verificar invariantes de cantidad y trazabilidad.
5. Commit.

### Task 5: Artículos con tipo operativo

**Files:**
- Modify: `backend/src/modules/articles/entities/article.entity.ts`
- Modify: `backend/src/modules/articles/dto/article.dto.ts`
- Modify: `backend/src/modules/articles/articles.service.ts`
- Modify: frontend ABM de artículos y tipos API.
- Test: e2e de CORTE, PROCESO y COMPRA.

**Steps:**
1. Escribir tests de validación y persistencia del tipo/proceso.
2. Confirmar fallo.
3. Implementar enums y campos; no asociar compras externas ni stock de producto terminado.
4. Verificar tests y build.
5. Commit.

### Task 6: API y frontend de Pedidos

**Files:**
- Create: `backend/src/modules/customer-orders/customer-orders.controller.ts`
- Create: `backend/src/modules/customer-orders/customer-orders.service.ts`
- Create/Modify: API client y rutas `/pedidos`, `/pedidos/nuevo`, `/pedidos/[id]`.
- Tests: e2e y tests de cliente API.

**Steps:**
1. Escribir tests de crear borrador, confirmar, agregar ítems y listar composición.
2. Confirmar fallo.
3. Implementar endpoints con permisos explícitos.
4. Implementar generación manual de órdenes por ítem y preparación parcial.
5. Verificar browser real en `localhost:3000`.
6. Commit.

### Task 7: Estados globales, auditoría y semáforo preparado

**Files:**
- Create: auditoría de modificaciones de pedidos.
- Modify: dashboard y consultas.
- Tests: reglas por ítem, pedido mixto y fecha.

**Steps:**
1. Escribir tests de pedido completo y edición independiente de ítems.
2. Implementar derivación y auditoría.
3. Exponer datos necesarios para semáforo sin fijar fórmula no acordada.
4. Verificar build, unit, e2e y flujo funcional.
5. Commit.
