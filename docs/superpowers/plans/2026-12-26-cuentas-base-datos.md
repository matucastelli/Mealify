# Etapa 3 de Mealify fitness: plan de implementación

> Armado el 2026-12-26 a partir del diseño aprobado: `docs/superpowers/specs/2026-12-26-cuentas-base-datos-design.md`. Un PR por commit desde `mejoras-critica`, mergeado con "Create a merge commit" antes de empezar el siguiente.

Son 6 PRs. Hasta el 3.6, las cuentas solo se ven en local y en los previews (`VITE_CUENTAS=si`): en producción la app sigue igual que hoy.

**Claves**: las carga siempre el usuario, en el panel de cada servicio, en `.env` y en Vercel. No se pegan en el chat ni se commitean.

**Diseño**: lo que figura como "boceto pendiente" se muestra con opciones y se elige antes de programarlo.

## 3.1 Base de datos y seguridad
**Antes (usuario)**: crear el proyecto en Supabase; en `.env` de las dos compus y en Vercel, cargar `VITE_SUPABASE_URL`, `VITE_SUPABASE_CLAVE_PUBLICABLE` y `SUPABASE_CLAVE_SECRETA`; en Vercel, `CRON_SECRET`. En el panel, exigir contraseñas de 8 caracteres y apagar "Automatically expose new tables".

- `npm install @supabase/supabase-js` (aprobada el 2026-12-26). En la otra compu, `npm install` después del pull.
- `supabase/migraciones/001_cuentas.sql`: tablas `perfiles`, `favoritos`, `plan`, `compras` y `pesos` con sus validaciones; RLS y políticas de las cuatro operaciones para `authenticated`; permisos explícitos y ninguno para `anon`; funciones `importar_datos` y `reemplazar_plan` (`security invoker`, `search_path = ''`, sin permiso de ejecución para `anon`). Lo corre el usuario en el SQL Editor.
- `api/mantener.js`: revisa `CRON_SECRET` (401 si falta o no coincide) y hace una consulta mínima. `vercel.json` con tres tareas diarias en horarios distintos.
- `scripts/probar-rls.mjs`: crea dos usuarios de prueba con la clave secreta, comprueba todos los accesos cruzados y sin sesión, y los borra al terminar.

**Verificación**: `probar-rls.mjs` completo; las dos funciones con una carga que falla a la mitad (no tiene que quedar nada); `/api/mantener` sin clave da 401; `npm run build` y `sb_secret_` no aparece en `dist/`. Después del merge, revisar en Vercel que las tareas corrieron.

## 3.2 Ingreso y cuenta
**Antes (usuario)**: Gmail nuevo con verificación en dos pasos y contraseña de aplicación, cargado como SMTP en Supabase; credencial de Google con la dirección de vuelta que da Supabase; direcciones permitidas (producción, `http://localhost:5173/**` y los previews); `VITE_CUENTAS=si` en `.env` y en Preview de Vercel.
**Bocetos pendientes**: código y contraseña nueva; cuenta en el menú lateral del celular.

- `src/lib/supabase.js`: cliente único con flujo PKCE; `null` si `VITE_CUENTAS` no está prendida.
- `src/hooks/useSesion.js`: usuario, estado (`cargando`, `sinCuenta`, `conCuenta`) y las acciones: entrar, crear cuenta, confirmar código, recuperar, cambiar contraseña, Google y salir. Errores en español.
- `ModalIngreso.jsx` (boceto A) sobre `Modal.jsx`, con sus pasos: entrar, crear cuenta, código, recuperar y contraseña nueva. Campos con `autocomplete` correcto para los gestores de contraseñas.
- `MenuCuenta.jsx` y `Header.jsx`: "Entrar", o el círculo con el menú (teclado, Escape, clic afuera).
- `App.jsx`: al volver de Google se abre la app sin pasar por la portada.
- `ModalReceta.jsx`: el respaldo en HTML de Spoonacular se muestra como texto.
- Plantillas de mail en español con el código (`supabase/plantillas/`, se pegan en el panel).

**Verificación**: crear cuenta, código mal y vencido, entrar, contraseña equivocada, recuperar, Google en local y en un preview, el mismo mail por las dos vías, cerrar sesión; una receta sin pasos separados; teclado, contraste y anchos; con `VITE_CUENTAS` apagada, nada cambia.

## 3.3 Datos en la cuenta
- `src/lib/datosCuenta.js` (funciones puras): pasa de las tablas a la forma de localStorage y al revés. `perfil.peso` sale del último peso; los ids del plan son string y los de favoritos, número.
- `src/lib/sincronizar.js`: traer todo, y guardar los cambios de a uno y en orden. Si falla, vuelve a traer y avisa.
- `storage.js`: `cuentaLocal` y `borrarDatosLocales` (no toca el cache de recetas). Las claves y formas actuales no cambian.
- Los cuatro hooks (`useFavoritos`, `usePlanSemanal`, `useCompras`, `usePerfil`) guardan además en la cuenta cuando hay sesión. Los componentes no cambian.
- `useSincronizacion`: trae los datos al abrir y al volver a la app (`visibilitychange`), si no hay cambios guardándose.
- Cerrar sesión, o entrar con otra cuenta, borra la copia local.
- En este PR, entrar con datos viejos en el dispositivo no los sube ni los borra: queda para el 3.4.

**Verificación**: `scripts/probar-cuenta.mjs` (ida y vuelta de cada dato); dos navegadores con la misma cuenta y cambios cruzados; mover y reordenar en el plan; sin conexión (aviso y vuelta atrás); borrar un peso y deshacer; cambiar de cuenta sin que se mezclen datos.

## 3.4 Migración
- `src/lib/migracion.js` (función pura): con `cuentaLocal`, los datos del dispositivo y los de la cuenta, decide entre usar, limpiar, cargar, subir o preguntar.
- Cuenta vacía: `importar_datos` y aviso "Pasamos tus datos a tu cuenta".
- `ModalMigracion.jsx` (boceto A): los dos planes con recetas y días, y la lista de lo que se borra. Sin planes para elegir, solo informa. × y Escape cancelan el ingreso.
- Elegir el plan del dispositivo llama a `reemplazar_plan`, con sus compras. La copia local se reemplaza solo después de que la cuenta confirma.

**Verificación**: cada fila de la tabla de migración de la spec, en `probar-cuenta.mjs` y en el navegador; plan de un lado vacío e iguales; corte de red en el medio y reintento; perfil viejo sin pesos; compras viejas con clave `nombre|unidad`.

## 3.5 App limitada sin cuenta
- `InvitacionCuenta.jsx` (boceto 1): ícono, título y frase propios de Favoritos, Planificador, Lista de compras y Mi progreso. Si hay datos de antes, dice cuántos y que se pasan a la cuenta.
- ★ y "Agregar al plan" sin cuenta abren el ingreso, en las tarjetas y en el detalle.
- La bienvenida pasa a después de entrar (y de la migración), si no hay perfil ni `perfilOmitido`.
- Mientras se comprueba la sesión no se muestra la invitación, para que no parpadee.
- Textos de la portada: revisar que no prometan guardar sin cuenta.

**Verificación**: recorrido sin cuenta completo; datos viejos intactos hasta entrar; bienvenida una sola vez y no encima de la ventana de migración; teclado, contraste y anchos.

## 3.6 Borrar la cuenta y lanzamiento
**Antes de lanzar:** hacer la página de política de privacidad (qué se guarda, para qué, y cómo borrarlo; diseño y texto a elegir con el usuario), cargarla en Google Auth Platform > Desarrollo de la marca y publicar la app. Google no deja publicarla sin eso.

**Boceto pendiente**: confirmación para borrar la cuenta.

- `api/cuenta.js`: solo acepta `DELETE`, comprueba la sesión en Supabase y borra a ese usuario con la clave secreta. El id nunca viene del pedido.
- Confirmación en `MenuCuenta`; al terminar se borra la copia local y se vuelve a la app sin cuenta.
- Texto al crear la cuenta: qué se guarda y que se puede borrar todo.
- `CLAUDE.md`: stack, estructura, claves nuevas del `.env` y la aclaración de que la clave publicable sí puede ir al cliente. `README.md`: cuentas y base de datos.
- **Lanzamiento (usuario)**: `VITE_CUENTAS=si` en Production de Vercel y publicar la pantalla de Google para cualquier usuario.

**Verificación**: borrar sin sesión y con una sesión inválida da 401; después de borrar no queda ninguna fila; `probar-rls.mjs` otra vez; en producción, crear una cuenta, migrar, usarla en dos dispositivos y borrarla. A las dos semanas, revisar que el proyecto no se pausó.

## Revisión de detalles (antes de prender las cuentas en producción)
Pedida por el usuario el 2026-12-27: con todo programado, recorrer la app pantalla por pantalla y decidir juntos qué mejorar. Ideas anotadas hasta ahora:
- Pedir la contraseña dos veces al restablecerla (ver también al crear la cuenta y al cambiarla).
- Contraseñas más seguras que solo 8 caracteres: símbolos, números, mayúsculas. La regla tiene que ser la misma en la app (`src/lib/ingreso.js`) y en Supabase.
- La invitación dice "Entrá y los pasamos a tu cuenta", pero si la cuenta ya tiene datos hay cosas del dispositivo que se borran (la ventana lo avisa antes). Ver si conviene otro texto.
- Repasar juntos el texto completo de la página de privacidad.

## Orden y dependencias
3.1 → 3.2 → 3.3 → 3.4 → 3.5 → 3.6. Cada uno necesita el anterior. La etapa 4 arranca después del 3.6.
