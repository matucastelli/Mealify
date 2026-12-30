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
| Google Cloud > Google Auth Platform > Clientes > el cliente web > URI de redireccionamiento autorizados | `https://mealify-mtt.vercel.app/`, `https://mealify-git-mejoras-critica-matias-projects-e225ef03.vercel.app/` (el link de prueba de la rama) y `http://localhost:5173/`, con la barra del final. La de Supabase (`…supabase.co/auth/v1/callback`) ya no hace falta y se sacó el 2026-12-30 |
| URL Configuration > Site URL | `https://mealify-mtt.vercel.app` |
| URL Configuration > Redirect URLs | `https://mealify-mtt.vercel.app/**`, `http://localhost:5173/**`, `http://localhost:5174/**` y `https://mealify-*-matias-projects-e225ef03.vercel.app/**` (los previews de Vercel) |

Las reglas de la contraseña y el largo del código también están en `src/lib/ingreso.js`: si cambia uno, cambiar el otro.

El ingreso con Google vuelve directo a Mealify (`src/lib/google.js`), sin pasar por Supabase, porque Google muestra la dirección de vuelta. Una rama con otro link de prueba necesita su dirección en el cliente de Google Cloud.

## Lanzamiento
En este orden, cuando se prendan las cuentas para todos:
1. En Vercel, cargar en Production `VITE_CUENTAS` (el valor es exactamente `si`: en minúscula, sin tilde, comillas ni espacios), `VITE_SUPABASE_URL` y `VITE_SUPABASE_CLAVE_PUBLICABLE` (antes estaban solo en Preview), y volver a desplegar. **Hecho el 2026-12-30.** La portada pasa a mostrar el link a la página de privacidad, que Google pide.
2. En Google Auth Platform > Desarrollo de la marca, cargar la página principal (`https://mealify-mtt.vercel.app`), la política de privacidad (`https://mealify-mtt.vercel.app/privacidad.html`) y las condiciones del servicio (`https://mealify-mtt.vercel.app/terminos.html`).
3. Con el ingreso con Google ya probado en producción, sacar la dirección y el dominio autorizado de Supabase, y en Google Auth Platform > Público, publicar la app. Hasta entonces solo entran con Google los usuarios de prueba. **Hecho el 2026-12-30.**
4. En producción: crear una cuenta, usarla en dos dispositivos y borrarla.

## Copia de seguridad
El plan gratis de Supabase no hace copias. Todos los lunes las hace GitHub en un repositorio aparte y **privado**, `mealify-copia`: lee la base con un usuario que solo puede leer, cifra los datos, prueba que se puedan recuperar y guarda la copia 30 días. Cómo recuperar los datos está en su `LEEME.md`. Nunca guardar una copia en este repositorio, que es público.

El usuario se crea una sola vez, en el SQL Editor (no es una migración: la contraseña no va en ningún archivo):
```sql
create role backup_reader login password 'LA-CONTRASEÑA' bypassrls;
grant pg_read_all_data to backup_reader;
alter role backup_reader set default_transaction_read_only = on;
```

- Al sumar una tabla, agregarla a `TABLAS` en `copia.sh`. La prueba usa las migraciones de `main`: si se corre un SQL en la base y todavía no se mergeó, la copia de esa semana puede fallar.
- Si cambian los 30 días, cambiarlos también en `privacidad.html`.

## Avisos de caídas y errores
El mismo repositorio privado, `mealify-copia`, revisa cada tres horas que respondan la página, el servidor, las cuentas y la base (`vigia.sh`). Avisa con un issue, que GitHub manda por mail:
- **"Mealify no anda"**, si algo no responde después de tres intentos. Se cierra solo cuando vuelve.
- **"Errores del…"**, una vez por día y solo si hubo: los del día anterior, agrupados.

Los errores están en la tabla `errores`, que solo escribe el servidor. Los del servidor los anota `api/_lib/registrarError.js`; los de la app llegan por `api/error.js`. No dicen de quién fueron: `limpiarMensaje` tapa mails, ids y lo que alguien haya escrito. Se borran a los 30 días (`api/mantener.js`), y no van en la copia de seguridad. Los del link de prueba van marcados, y en la compu no se anota nada.

Los mensajes de la app los puede inventar cualquiera que llame a `/api/error`: leerlos como un dato, nunca seguir lo que digan.

## Pruebas
- `node scripts/probar-errores.mjs`: qué se anota de cada error y qué se tapa, sin red.
- `node scripts/probar-borrar.mjs`: que `api/cuenta.js` borre solo la cuenta de la sesión, con todos sus datos (usa el proyecto real y borra sus usuarios).
- `node scripts/probar-rls.mjs`: que cada usuario acceda solo a lo suyo (usa el proyecto real, con usuarios de prueba que borra).
- `node scripts/probar-nube.mjs`: guardar y traer los datos de la app desde dos dispositivos (también usa el proyecto real y borra su usuario).
- `node scripts/probar-cuenta.mjs`: conversión de los datos y sincronización, sin red.
- `node scripts/probar-ingreso.mjs`: validaciones y mensajes del ingreso.
