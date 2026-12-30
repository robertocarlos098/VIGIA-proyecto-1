# Motor de pagos

- Codigo intacto en `02-backend/server.js`: `planes.checkout` crea la orden y `planes.capture` confirma el pago y activa el plan.
- En la app: `01-frontend/01-mobile/index.html` recoge el regreso de PayPal y activa el plan.
- Llaves solo por entorno: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`.
- No se cambio ningun precio, plan ni ruta de pago en esta reorganizacion.
