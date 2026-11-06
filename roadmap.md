# Roadmap AYNI

## Hecho
- Encabezado móvil de inicio muestra «Iniciar sesión» y «Crear cuenta» con tamaños compactos en pantallas estrechas.
- Recojo por taller: horarios y preparación, selección de fecha/hora por artesano, cotización con recojo S/0, estados independientes y avisos de demora dentro de AYNI. 69 pruebas pasan y compilación correcta; checkout de envío, campana y pedido anterior comprobados con compradora sin modificar sus datos.
- Perfil del taller unificado sin vista previa duplicada: portada, foto circular superpuesta, información, historia y redes guardadas; productos y reseñas reales. Pruebas de permisos pasan; comprador bloqueado al entrar y guardar en un taller ajeno.
- Barra superior más alta (81px móvil / 85px desktop), textos 16px, buscador ampliado, carrito y botón de catálogo más visibles.
- Visibilidad de la navegación por tipo de usuario: visitante sin carrito; comprador con carrito; artesano sin carrito. Verificado en navegador (visitante → comprador → cierre de sesión) y con pruebas automáticas.
- Botón «Añadir al carrito» con −/+ en las tarjetas del catálogo.
- Seguir talleres + notificaciones por publicaciones reales.

## Pendiente
- Corregir y verificar el flujo de compra simulada solo en la vista previa, sin habilitar cobros o pedidos gratuitos en la web publicada.
- Activar sincronización automática Make/Sheets de pedidos nuevos y cambios de estado solo tras verificar actualización de una misma fila y reintentos sin duplicados; bloqueado por escenario Make con solo Webhook + Add a Row, sin búsqueda/actualización. La propietaria pide mantenerlo apagado hasta completar esa configuración.
- Probar compra completa con recojo y guardado de horarios como artesano propietario: ningún taller tiene recojo activado y no hay sesión de artesano autorizada; prueba transaccional bloqueada por permisos de la conexión de pruebas. No se cambiaron pedidos ni horarios existentes.
- Verificar guardado en el editor unificado con una sesión de artesano propietario; acceso a la cuenta de artesana no autorizado.
- Borrar cuentas test+…@example.com.
- Probar a mano el flujo de reseñas (artesana avanza pedido a «Entregado» → compradora deja reseña → perfil público).
