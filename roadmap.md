# Roadmap AYNI

## Hecho
- Historias: consultar todos los talleres públicos sin límite de página, actualizar tarjetas y cantidades automáticamente y verificar carrusel de tres tarjetas en escritorio y navegación móvil.
- Compras simuladas autorizadas también en la web publicada: servidor permite solo AYNI/vistas previas y pedidos propios, configuración refrescada al entrar; 17 pruebas pasan, formularios de tarjeta/Yape habilitan confirmación con respuestas locales controladas, sin cobros ni pedidos de prueba.
- Confirmación independiente de compra simulada a Make: secretos propios guardados, seis campos reales del pedido y reserva persistente; 39 pruebas y verificación transaccional pasan, sin envíos reales ni cambios en automatizaciones existentes.
- Talleres retirados excluidos de la lista principal del panel y estadísticas; solo visibles al elegir «Retirados» para restaurarlos, incluso tras actualizar.
- Administradora: papelera con confirmación para retirar talleres de perfiles e historias públicos y opción de restaurar; cuentas, productos y pedidos conservados. 20 pruebas pasan; retiro persistente y restauración comprobados con Taller Prueba, que quedó visible como antes; confirmación móvil sin desbordamiento.
- Panel administrador rediseñado con menú lateral, estadísticas y gráfico de los nueve talleres existentes, filtros de estado y región, búsqueda, orden y paginación; revisión conservada. 17 pruebas pasan y escritorio/móvil (320–1719 px) comprobados sin desbordamiento, sin aprobar/rechazar talleres ni modificar base de datos o notificaciones.
- Cuenta del equipo solo admin: Mi panel abre administración, no accede a paneles de comprador/artesano; aviso persistente de aprobación privado en la campanita del dueño, sin notificar compradores; 21 pruebas pasan y acceso real comprobado, sin aprobar talleres para probar.
- Panel administrativo privado: cuenta del equipo autorizada, nueve talleres existentes con datos y lista de campos obligatorios; Rossiley y Artesanías María comprobados en pantalla, visitantes y no administradores bloqueados, autoverificación rechazada con 403 y 38 pruebas pasan; sin crear usuarios ni revisar talleres reales.
- Stock bajo: secretos de AYNI_Stock_Bajo guardados, captura privada tras compra confirmada con stock ≤3, nueva alerta solo tras reposición >3 y envío HTTPS con reserva única; 34 pruebas y prueba transaccional pasan, sin eventos ni correos enviados.
- Recuperación de contraseña para compradores y artesanos: enlace de Cloud Auth, confirmación de nueva contraseña y bloqueo de enlaces inválidos; 34 pruebas pasan y pantallas verificadas con respuestas controladas, sin cambiar cuentas ni integrar Make.
- Carritos abandonados: recordatorio_enviado_at, reserva atómica por usuario/actividad, confirmación idempotente, reinicio al modificar carrito y consulta mínima de 24 horas; 17 pruebas pasan y llamadas con clave real verificadas sin correos.
- Make: añadir comprador_correo desde la cuenta autenticada vinculada al pedido, conservando campos y deduplicación; sin modificar compras ni reenviar pedidos.
- Make: captura solo pedidos creados y pagados desde enabled_at; siete campos autorizados, deduplicación y ejecución cada minuto activadas. 17 pruebas pasan; ejecución local vacía devuelve sent=0 y consulta sin clave devuelve 401. No se enviaron pruebas ni pedidos antiguos.
- Avisos de pedidos nuevos para artesanos en la campanita: producto, cantidad, número y fecha; abren el pedido en «Mis pedidos». Verificado con la artesana del pedido #34.
- Checkout demo de vista previa: no solicita tarjeta/Yape, el servidor confirma el pedido sin cobro y muestra «¡Pedido confirmado! Compra simulada, sin cobro real». Probado de principio a fin con pedido #31 (S/18.00): aparece confirmado en la compra y en «Mis pedidos»; la web publicada conserva el bloqueo.
- Encabezado móvil de inicio muestra «Iniciar sesión» y «Crear cuenta» con tamaños compactos en pantallas estrechas.
- Recojo por taller: horarios y preparación, selección de fecha/hora por artesano, cotización con recojo S/0, estados independientes y avisos de demora dentro de AYNI. 69 pruebas pasan y compilación correcta; checkout de envío, campana y pedido anterior comprobados con compradora sin modificar sus datos.
- Perfil del taller unificado sin vista previa duplicada: portada, foto circular superpuesta, información, historia y redes guardadas; productos y reseñas reales. Pruebas de permisos pasan; comprador bloqueado al entrar y guardar en un taller ajeno.
- Barra superior más alta (81px móvil / 85px desktop), textos 16px, buscador ampliado, carrito y botón de catálogo más visibles.
- Visibilidad de la navegación por tipo de usuario: visitante sin carrito; comprador con carrito; artesano sin carrito. Verificado en navegador (visitante → comprador → cierre de sesión) y con pruebas automáticas.
- Botón «Añadir al carrito» con −/+ en las tarjetas del catálogo.
- Seguir talleres + notificaciones por publicaciones reales.

## Pendiente
- Aviso inmediato al artesano por pedido confirmado: URL del nuevo webhook ya guardada (MAKE_ARTISAN_ORDER_WEBHOOK_URL); falta publicar y comprobar en Make la recepción de una compra simulada; la vista del panel del artesano no se comprobó en pantalla por falta de sesión de artesano.
- Ampliar `/admin` con siete secciones de gestión y métricas reales, desempeño por taller, Excel de ocho hojas, CSV y envío del enlace de descarga exclusivamente a ayniartesaniasperuanas@gmail.com por solicitud de un administrador autorizado; no publicar ni enviar reportes reales durante las pruebas.
- Publicar la habilitación de compras simuladas y comprobar una próxima compra autorizada; no se realizó compra completa porque la cuenta tenía carrito vacío y no se deben generar eventos/correos reales de prueba.
- Publicar la confirmación independiente de compra simulada y comprobar en Make la recepción de una próxima compra autorizada; no se enviaron pruebas al webhook.
- Publicar la alerta de stock bajo y comprobar la recepción de la próxima venta elegible en Make; el destino real no se ha probado con eventos y Make debe deduplicar por evento_id antes del correo.
- Publicar la recuperación de contraseña y comprobar la entrega de un enlace real en un correo autorizado; no se enviaron correos ni se cambiaron cuentas para probar.
- Verificación transaccional de reserva y reinicio en datos reales: la conexión de pruebas no tiene permiso sobre abandoned_carts; no se modificaron carritos para probar ni se enviaron correos.
- Publicar los cambios para que la ejecución programada de Make acepte confirmed-orders-v2 en la web publicada; las versiones anteriores rechazan ese cuerpo y no envían datos incompletos.
- Verificar el pedido demo en el panel de la artesana: la sesión de prueba de esa cuenta fue rechazada, por lo que no se pudo confirmar en pantalla.
- Verificar deduplicación en Make/Sheets y recordatorios: depende de la configuración externa de Make; no realizar pruebas reales ni enviar correos.
- Probar compra completa con recojo y guardado de horarios como artesano propietario: ningún taller tiene recojo activado y no hay sesión de artesano autorizada; prueba transaccional bloqueada por permisos de la conexión de pruebas. No se cambiaron pedidos ni horarios existentes.
- Verificar guardado en el editor unificado con una sesión de artesano propietario; acceso a la cuenta de artesana no autorizado.
- Borrar cuentas test+…@example.com.
- Probar a mano el flujo de reseñas (artesana avanza pedido a «Entregado» → compradora deja reseña → perfil público).
