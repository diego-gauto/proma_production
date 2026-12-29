# Restauración de cortes del pedido 9

## Objetivo
Recuperar únicamente los cortes que pertenecían a PED-2026-000009, incluyendo cargas ya realizadas, sin asociar cortes de QA/Avíos.

## Fases
- [x] Leer AGENTS y documentación obligatoria.
- [x] Inspeccionar base actual y confirmar que los OC existentes no pertenecen al pedido 9.
- [ ] Comparar respaldos/historial para recuperar la relación exacta.
- [ ] Restaurar datos faltantes con una operación reversible y documentada.
- [ ] Verificar API, base, build/tests y pantalla del pedido.

## Errores
- El sandbox no pudo construir bubblewrap al consultar Docker; se repitió con autorización de entorno y funcionó.


## Tarea actual: navegación y listados de órdenes (2026-12-28)

### Objetivo
Hacer visible la sección `Órdenes` en la barra y separar los tres tipos de órdenes de pedidos de cliente (`CORTE`, `PROCESO` y `PREPARACION`) en listados independientes, respetando el acceso de cada usuario.

### Fases
- [x] Definir fuente de datos, permisos y casos de prueba.
- [x] Implementar endpoint/listado y navegación.
- [x] Verificar pruebas, build y rutas reales; la inspección visual quedó bloqueada por el sandbox.

### Errores de esta tarea
- `apply_patch` falló intermitentemente al leer el workspace por `mountinfo path is not absolute`; los cambios puntuales se verificaron con build/tests/diff.
- `view_image` no pudo abrir la captura por el mismo bloqueo del sandbox.


## Tarea actual: formulario de orden de corte y planilla (2026-12-28)

- [x] Leer AGENTS y documentación obligatoria; preservar cambios existentes.
- [x] Implementar modelo visual: avíos con color/aclaración; bordado y estampado solo con ubicación.
- [x] Añadir serialización testeable de todos los campos.
- [x] Resolver descarga XLSX sin plantilla física disponible.
- [x] Verificar flujo real en navegador, persistencia API, XLSX, build, tests y limpieza de datos.

## Resultado de verificación

- Se probaron los cinco checks, tela principal/color, tela complementaria/color/uso, talle de tres dígitos, colores y aclaraciones de avíos, ubicaciones de bordado/estampado y observaciones.
- Se creó una OC real de prueba, se verificó su API y su XLSX, y se eliminaron las dos OCs de prueba restaurando CHO2000 y GOR3040 a su snapshot previo.
- El helper `view_image` continuó bloqueado por el sandbox; se capturó PNG y se verificaron sus dimensiones mediante CDP: modal 1026x503 dentro de viewport 1050x609, sin overflow horizontal.
