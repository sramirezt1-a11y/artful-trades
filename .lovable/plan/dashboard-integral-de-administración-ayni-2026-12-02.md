# Dashboard integral de administración AYNI

## Alcance

Ampliar el panel privado `/admin` con siete secciones, conservando su identidad visual y las funciones actuales de revisión, retiro y restauración de talleres. No se modificarán compras, pedidos, registros, comisiones existentes ni automatizaciones de Make.

1. **Resumen general:** compradores, artesanos, estados de talleres, productos, pedidos, ventas simuladas, ticket promedio, comisión y gráficos por fecha.
2. **Gestión de artesanos:** tabla actual, revisión y visibilidad; «Ver desempeño» abrirá inventario, pedidos, unidades, ventas, comisión e ingreso del taller.
3. **Compradores:** registros reales con buscador, filtros, pedidos y compras simuladas acumuladas.
4. **Pedidos:** tabla general con comprador, talleres, productos, cantidades, importes, entrega, pago simulado y estado; filtros y detalle.
5. **Productos e inventario:** catálogo completo con categoría, precio, stock, unidades vendidas, agotados, bajo stock y más vendidos.
6. **Comisiones AYNI:** cálculo por línea con el precio histórico del pedido, 10% para AYNI y 90% para el artesano; envío excluido, cancelados excluidos y pedidos múltiples distribuidos sin duplicar. Separar importes proyectados y entregados, siempre identificados como simulados.
7. **Reportes y métricas:** filtros comunes de fechas, taller y estado; indicadores y gráficos; Excel de ocho hojas y CSV compatible con Google Sheets.

## Datos y seguridad

- Añadir funciones de servidor exclusivas para administradores, verificando `has_role()` antes de cualquier lectura privilegiada.
- Reutilizar `orders`, `order_items`, `products`, `profiles`, `user_roles`, `artisan_workshops` y categorías existentes; no crear datos ficticios ni cambiar el esquema.
- Centralizar agregaciones y filtros en funciones puras con pruebas concretas para comisión, cancelados, entregados, pedidos compartidos y bajo stock.
- Mantener los correos, teléfonos y demás datos personales inaccesibles fuera del rol administrador.

## Exportación y correo

- Generar Excel con ocho hojas y CSV a partir del mismo alcance filtrado que ve la administradora.
- El servicio de correo de AYNI no admite adjuntos: el correo incluirá un enlace privado y temporal para descargar el Excel, sin exponer datos ni secretos en el navegador.
- El destinatario será siempre `ayniartesaniasperuanas@gmail.com`, fijado en el servidor; nunca se aceptará un destinatario desde el navegador y solo un administrador autorizado podrá solicitar el envío.
- El proyecto todavía no tiene un dominio de correo configurado. El envío quedará identificado como pendiente de esa configuración, sin prometer entregas ni realizar envíos de prueba.

## Verificación

- Pruebas de cálculos, filtros y archivos exportados.
- Comprobación de compilación y pruebas existentes.
- Recorrido en navegador como administradora: siete secciones, desempeño, detalle de pedido, filtros y descargas; comprobar también móvil y acceso denegado a no administradores.
- No publicar ni enviar reportes reales durante las pruebas.
