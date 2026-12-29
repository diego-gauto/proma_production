# Progreso

- 2026-12-23: inspeccionados esquema y filas actuales de orders/order_parts/part_cut_loads.
- Próximo: consultar dumps sin tocar la base de producción local.


## 2026-12-28 — navegación y listados de órdenes

- Leídos AGENTS, PRD, visión, plan de implementación y skills de brainstorming, planificación, TDD e interfaz.
- Confirmado que el workspace está sucio por cambios previos del usuario; se preserva y no se descarta nada.
- Pendiente: elegir integración que permita separar los tres tipos sin destruir el tablero legacy.

- 2026-12-28: agregada pantalla /ordenes con tres listados de operaciones activas: corte, trabajo y preparación.
- 2026-12-28: barra renombrada de “Cortes” a “Órdenes” y habilitada también para Diseño/Expedición; contemplado `produccion@promatex.srl`.
- 2026-12-28: pruebas focalizadas 2/2, tests frontend 27/27, TypeScript y build Next.js correctos; rutas /ordenes, /pedidos y /pedidos/PED-2026-000009 respondieron 200.


## 2026-12-28 — formulario de corte verificado

- Corregido el formulario para que Morley/Rib/Cuello y puño acepten color y aclaración; Bordado/Estampado acepten únicamente ubicación.
- Añadido `buildCutDetails` y test de serialización.
- Corregida la descarga XLSX: responde 200 con `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` aun sin plantilla física; el contenido generado fue inspeccionado.
- Verificación real: 30 tests frontend, 75 tests backend, 3 e2e backend, builds backend/frontend correctos, ruta 200 y sin overlay en localhost:3000.
- Limpieza: eliminadas OC-2026-000003 y OC-2026-000004 de prueba; pedido 9 queda sin esas operaciones y con CHO2000/GOR3040 restaurados.


## 2026-12-28 — visibilidad Diseño/Producción y tizada

- Causa: la vista ocultaba las operaciones para Diseño y mezclaba el estado del artículo con el de la orden.
- Corregido: Diseño ve la fila de la OC con sector/estado/acción; las cargas y faltantes quedan ocultos para Diseño.
- Corregido: aprobación de Producto/Bordado/Estampado queda en el artículo; Falta tizada queda en la OC.
- Corregido: acción de tizada unificada con el estilo naranja de acciones y layout sin overflow.
- Verificación real: Diseño muestra OC-2026-000003, Diseño, Tizada pendiente, Artículo aprobado y Falta aprobar Bordado; Producción muestra la misma OC y las 3 acciones de producción en un artículo sin orden. Sin overlays ni overflow a 1050x609.
- Tests: frontend 32/32, backend 75/75; builds frontend/backend correctos; localhost:3000 responde 200.
- Capturas finales: verification-design-order9-final.png y verification-production-order9-final.png.
