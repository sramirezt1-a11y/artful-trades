# Recordatorio de carrito abandonado

No se modificaron escenarios ni horarios de Make. Publicar los cambios antes de utilizar la nueva dirección en la web publicada.

Verificación: 17 pruebas automáticas pasan; con la clave real la consulta devuelve 200 y las solicitudes sin clave devuelven 401. La reserva de un usuario inexistente devuelve 409. La prueba transaccional de un carrito existente fue bloqueada por los permisos de la conexión de pruebas y se revirtió; no se enviaron correos ni se alteraron carritos para probar.

Todas las solicitudes usan POST, `Content-Type: application/json` y `x-make-apikey` con la clave existente (`MAKE_API_KEY_NEW` o `MAKE_API_KEY`). Nunca colocar la clave en el cuerpo ni en la URL.

## 1. Consultar

`https://artful-trades.lovable.app/api/public/make-abandoned-carts`

```json
{"_inactive_hours":24}
```

Devuelve `{"carritos":[...]}` con los campos existentes. Solo incluye carritos con al menos 24 horas de inactividad, productos todavía en el carrito, estado activo, sin reserva y sin recordatorio enviado. El parámetro puede omitirse; 48 sigue permitido, pero valores inferiores a 24 devuelven 400.

## 2. Reservar antes de enviar

`https://artful-trades.lovable.app/api/public/make-abandoned-carts-reminder`

```json
{
  "accion":"reservar",
  "usuario_id":"UUID recibido en la consulta",
  "ultima_actividad":"fecha exacta recibida en la consulta"
}
```

Enviar el correo **únicamente** si la respuesta es HTTP 200 y `reservado:true`. Guardar el `reserva_id` devuelto. HTTP 409 y `reservado:false` significa que no debe enviarse: otro proceso reservó, cambió el carrito, fue comprado, ya se envió o no cumple las 24 horas.

## 3. Confirmar solo tras un envío exitoso

Misma dirección:

```json
{
  "accion":"confirmar",
  "usuario_id":"mismo UUID",
  "reserva_id":"token devuelto al reservar"
}
```

HTTP 200 devuelve `confirmado:true`, `usuario_id` y `recordatorio_enviado_at`, calculada por AYNI. Repetir la confirmación con el mismo token conserva la fecha: si falla esta llamada, reintentar **solo la confirmación**, no el correo.

La reserva no vence automáticamente. Ante un resultado de correo incierto o fallido queda bloqueada, para no enviar duplicados; no se incluyó liberación ni reenvío automático. Al modificar el carrito se reinicia el control y los tokens antiguos dejan de servir.

Este control es para un único recordatorio por período de inactividad del carrito. No cambia las automatizaciones actuales de pedidos a las 24 y 48 horas. La reserva evita autorizaciones concurrentes desde AYNI; Make debe respetar la respuesta y no volver a ejecutar el módulo de correo sobre una reserva ya utilizada.