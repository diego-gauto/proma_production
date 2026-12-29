# Hallazgos

- PED-2026-000009 fue restaurado previamente con 7 artículos y operaciones OP-2026-000001/002.
- Los OC-2026-000001/002/003 actuales pertenecen a Cliente Arbol / artículos QA-AVIOS, no al pedido 9.
- No se deben reutilizar esos OC como cortes del pedido 9.


## 2026-12-28 — hallazgos de la prueba completa

- El primer flujo detectó una falla real: la descarga llamaba a una plantilla `orden-corte.xlsx` inexistente y devolvía 500. Se corrigió con un XLSX de respaldo válido.
- La prueba final persistió: talle ST=101, tela principal/color, tela complementaria/color/uso, Morley/Rib/Cuello y puño con color y aclaración, Bordado=`Pecho`, Estampado=`Espalda`, observación.
- Se confirmó que la respuesta no agrega campos de color/aclaración a Bordado ni Estampado.


## 2026-12-28 — causa confirmada

- La condición de operaciones para Diseño ocultaba toda la sección de órdenes.
- itemState mostraba Falta tizada como estado del artículo, aunque corresponde a la orden de corte.
- A 1050px el contenedor y la grilla de acciones excedían el ancho disponible; se corrigió con box-sizing, mínimos de columnas y wrapping.
- Menú comprobado: Diseño CHO2000 = Aprobar Bordado; Producción GOR3040 = Generar orden de corte, Generar orden de trabajo, Enviar a Expedición · orden de preparación.
