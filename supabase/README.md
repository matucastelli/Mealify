# Supabase

Lo que hay en esta carpeta se aplica a mano en el panel de Supabase; nada se despliega solo.

- `migraciones/`: SQL de las tablas y los permisos. Cada archivo se corre una sola vez, en orden, en el SQL Editor.
- `plantillas/`: mails en español, con el código. Se pegan en [Email Templates](https://supabase.com/dashboard/project/_/auth/templates).

## Configuración del panel
| Dónde | Valor |
|---|---|
| Sign In / Providers > Email | Contraseña mínima de 8, código (OTP) de 6 números, confirmar el mail prendido |
| Email Templates > Confirm sign up | Asunto "Tu código de Mealify" y `plantillas/confirmar-cuenta.html` |
| Email Templates > Reset password | Asunto "Cambiá tu contraseña de Mealify" y `plantillas/recuperar-contrasena.html` |
| SMTP | `smtp.gmail.com`, puerto 465, con la casilla de Mealify y su contraseña de aplicación |
| Sign In / Providers > Google | Client ID y Client Secret de Google Cloud |
| URL Configuration > Site URL | `https://mealify-mtt.vercel.app` |
| URL Configuration > Redirect URLs | `https://mealify-mtt.vercel.app/**`, `http://localhost:5173/**`, `http://localhost:5174/**` y los previews de Vercel |

El largo de la contraseña y del código también está en `src/lib/ingreso.js`: si cambia uno, cambiar el otro.

## Pruebas
- `node scripts/probar-rls.mjs`: que cada usuario acceda solo a lo suyo (usa el proyecto real, con usuarios de prueba que borra).
- `node scripts/probar-nube.mjs`: guardar y traer los datos de la app desde dos dispositivos (también usa el proyecto real y borra su usuario).
- `node scripts/probar-cuenta.mjs`: conversión de los datos y sincronización, sin red.
- `node scripts/probar-ingreso.mjs`: validaciones y mensajes del ingreso.
