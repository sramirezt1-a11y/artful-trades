# Configuración pendiente de Make

El envío sigue apagado: el escenario aún no evita duplicados. No se han enviado pedidos ni correos reales.

## Registro de pedidos

1. El webhook recibe `pedido_id`, `fecha`, `estado`, `artesano_nombre`, `artesano_correo`.
2. Leer el encabezado `x-idempotency-key`: identifica la combinación de pedido y artesano. Guardarlo como `evento_id`.
3. Buscar esa clave antes de crear el registro. Si existe, reutilizarlo. Configurar ejecución secuencial y una clave única en el registro de Make: una búsqueda sola puede duplicar filas con ejecuciones simultáneas.
4. Responder satisfactoriamente únicamente después de guardar el registro. AYNI conserva la misma clave en todos los reintentos.
5. Mantener la hoja y el escenario privados: contienen el correo del artesano, autorizado por la propietaria. No incluyen datos del comprador, dirección ni datos bancarios.

## Consulta antes de cada recordatorio

Después de publicar estos cambios, usar una solicitud HTTP POST a:

`https://artful-trades.lovable.app/api/public/make-orders-state`

Encabezados: `Content-Type: application/json` y `x-make-apikey` con la credencial existente, guardada de forma segura en Make; no colocarla en la URL ni en Sheets.

Cuerpo:

```json
{"evento_id":"<clave recibida en x-idempotency-key>","horas":24}
```

Repetir con `horas: 48` para el segundo recordatorio. La consulta devuelve el estado actual y `enviar_recordatorio`. Enviar el aviso solo cuando sea `true`: han pasado al menos 24/48 horas desde el pago simulado confirmado, el pedido no está cancelado/entregado y el artesano todavía no lo ha aceptado. Cualquier avance desde «Pago confirmado» cuenta como gestionado. Consultar inmediatamente antes de enviar, no reutilizar un estado antiguo.

Make debe guardar una clave única por `evento_id` y plazo (24/48) para no repetir recordatorios. Un error o pedido no encontrado nunca autoriza un aviso.

## Activación

Falta configurar y comprobar en Make la recepción, el registro único y los recordatorios. Después se puede activar el control privado de AYNI y programar el envío automático periódico. La preparación actual no cambia pedidos existentes, pagos simulados, inventario ni campanitas. Los pedidos previos a la activación no se envían retroactivamente.