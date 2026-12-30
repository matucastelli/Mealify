# Supabase

Lo que hay en esta carpeta se aplica a mano en el panel de Supabase; nada se despliega solo.

- `migraciones/`: SQL de las tablas y los permisos. Cada archivo se corre una sola vez, en orden, en el SQL Editor.
- `plantillas/`: mails en español, con el código. Se pegan en [Email Templates](https://supabase.com/dashboard/project/_/auth/templates).

## Configuración del panel
| Dónde | Valor |
|---|---|
| Sign In / Providers > Email | Contraseña mínima de 8 y, en Password requirements, minúsculas, mayúsculas, números y símbolos; código (OTP) de 6 números, confirmar el mail prendido |
| Email Templates > Confirm sign up | Asunto "Tu código de Mealify" y `plantillas/confirmar-cuenta.html` |
| Email Templates > Reset password | Asunto "Cambiá tu contraseña de Mealify" y `plantillas/recuperar-contrasena.html` |
| SMTP | `smtp.gmail.com`, puerto 465, con la casilla de Mealify y su contraseña de aplicación |
| Sign In / Providers > Google | Client ID y Client Secret de Google Cloud |
| URL Configuration > Site URL | `https://mealify-mtt.vercel.app` |
| URL Configuration > Redirect URLs | `https://mealify-mtt.vercel.app/**`, `http://localhost:5173/**`, `http://localhost:5174/**` y `https://mealify-*-matias-projects-e225ef03.vercel.app/**` (los previews de Vercel) |

Las reglas de la contraseña y el largo del código también están en `src/lib/ingreso.js`: si cambia uno, cambiar el otro.

## Lanzamiento
En este orden, cuando se prendan las cuentas para todos:
1. En Vercel, cargar en Production `VITE_CUENTAS` (el valor es exactamente `si`: en minúscula, sin tilde, comillas ni espacios), `VITE_SUPABASE_URL` y `VITE_SUPABASE_CLAVE_PUBLICABLE` (antes estaban solo en Preview), y volver a desplegar. **Hecho el 2026-12-30.** La portada pasa a mostrar el link a la página de privacidad, que Google pide.
2. En Google Auth Platform > Desarrollo de la marca, cargar la página principal (`https://mealify-mtt.vercel.app`), la política de privacidad (`https://mealify-mtt.vercel.app/privacidad.html`) y las condiciones del servicio (`https://mealify-mtt.vercel.app/terminos.html`).
3. En Google Auth Platform > Público, publicar la app. Hasta entonces solo entran con Google los usuarios de prueba.
4. En producción: crear una cuenta, usarla en dos dispositivos y borrarla.

## Pruebas
- `node scripts/probar-borrar.mjs`: que `api/cuenta.js` borre solo la cuenta de la sesión, con todos sus datos (usa el proyecto real y borra sus usuarios).
- `node scripts/probar-rls.mjs`: que cada usuario acceda solo a lo suyo (usa el proyecto real, con usuarios de prueba que borra).
- `node scripts/probar-nube.mjs`: guardar y traer los datos de la app desde dos dispositivos (también usa el proyecto real y borra su usuario).
- `node scripts/probar-cuenta.mjs`: conversión de los datos y sincronización, sin red.
- `node scripts/probar-ingreso.mjs`: validaciones y mensajes del ingreso.
