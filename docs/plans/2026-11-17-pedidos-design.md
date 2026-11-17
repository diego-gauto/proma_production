# Diseño: Pedidos y órdenes operativas

## Objetivo

Introducir un nivel comercial superior a las órdenes de corte: un `Pedido` representa todo lo solicitado por un cliente y contiene ítems independientes. Cada ítem puede generar órdenes operativas de corte, proceso o preparación, y puede completarse en forma parcial mediante varias cargas u órdenes.

## Modelo de negocio

```text
Pedido
└── Ítems del pedido
    └── Órdenes operativas
        └── Cargas/avances
```

El pedido se crea primero en `BORRADOR` y luego pasa a `ACTIVO`. Sus ítems son independientes: que un ítem haya comenzado no bloquea la edición de otro que todavía no empezó.

Cada artículo define en su maestro el tipo de operación que corresponde:

- `CORTE`: genera una o varias órdenes de corte.
- `PROCESO`: genera una o varias órdenes de proceso; el proceso requerido también queda definido en el artículo.
- `COMPRA`: genera una orden de preparación interna. La compra ocurre fuera del sistema; la preparación registra el ingreso parcial o total del producto al pedido.

La cantidad original solicitada del ítem no se modifica por la producción o preparación. Un ítem se considera `LISTO` cuando la cantidad finalizada/preparada alcanza o supera la cantidad solicitada.

## Reglas de modificación

- `BORRADOR`: edición libre.
- Ítem `ACTIVO` sin ejecución iniciada: se puede editar directamente.
- Orden operativa iniciada: su cantidad queda congelada.
- Aumento posterior: crea una nueva orden operativa vinculada al mismo ítem.
- Reducción: solo afecta cantidades aún no iniciadas; nunca reduce lo ya iniciado o finalizado.
- Las modificaciones posteriores al inicio se auditan con usuario, fecha, motivo y valores anterior/nuevo.
- Agregar un ítem no afecta los demás ítems del pedido.

## Estados

Pedido: `BORRADOR`, `ACTIVO`, `COMPLETO`, `CANCELADO`.

Ítem: `PENDIENTE`, `EN_EJECUCION`, `PARCIAL`, `LISTO`, `CANCELADO`.

Orden operativa: conserva el flujo vigente para corte/proceso y agrega preparación para compras. Las cargas parciales se registran con cantidad, usuario, fecha y nota.

El pedido pasa a `COMPLETO` cuando todos sus ítems están `LISTO` o `CANCELADO` con motivo.

## Semáforo

El pedido conserva fecha de alta, fecha probable de despacho, avance por ítem, órdenes activas/finalizadas y días transcurridos. La fórmula definitiva de verde/amarillo/rojo queda pendiente de definición; no se hardcodea una interpretación de atraso antes de acordarla.

## Permisos

- Gerencia/Administración: crear, confirmar, modificar y cancelar pedidos; agregar ítems; generar órdenes; marcar preparaciones.
- Producción: consultar todos los pedidos y gestionar las órdenes autorizadas.
- Sectores: operar sus órdenes y avances.
- Depósito/usuario autorizado: cargar avances de órdenes de preparación.

## Estrategia de evolución

Se agregan `customer_orders` y `customer_order_items`, y se vinculan las órdenes de corte actuales mediante `customer_order_item_id`. No se elimina ni se renombra destructivamente el modelo existente. La pantalla de alta de orden se transforma progresivamente en alta de pedido y la creación de órdenes pasa a ser una acción explícita por ítem.

