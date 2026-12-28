# Etapa 3 de Mealify fitness: cuentas de usuario y base de datos

> Diseño armado con el usuario el 2026-12-26. Estado: **aprobado**.

## Objetivo
Que cada usuario tenga su cuenta y vea lo mismo en todos sus dispositivos. La base queda lista para que la etapa 4 (recetas propias) guarde ahí.

## Qué se decidió
| Tema | Decisión |
|---|---|
| Servicio | Supabase, plan gratis, con la librería `@supabase/supabase-js` |
| Ingreso | Google, o email y contraseña |
| Correo | Gmail nuevo, creado solo para Mealify, por SMTP |
| Sin cuenta | App limitada: buscar y ver recetas. Lo demás pide entrar |
| Qué se guarda | Todo: favoritos, plan, compras marcadas y ocultas, personas, perfil y pesos |
| Cuenta y dispositivo con datos distintos | Gana la cuenta; se puede copiar el plan del dispositivo, que reemplaza al de la cuenta |
| Pantalla de ingreso | Ventana simple sobre la app (boceto A) |
| Cuenta | Círculo con la inicial y menú, arriba a la derecha (boceto A) |
| Secciones sin cuenta | Invitación dentro de la sección (boceto 1) |
| Aviso de migración | Ventana para elegir entre los dos planes (boceto A) |

## Fuera de alcance
- Recetas propias (etapa 4): acá solo se deja previsto cómo se guardan.
- Cambios en vivo entre dos dispositivos abiertos a la vez (Realtime): se actualiza al volver a la app.
- Editar sin conexión: sin internet se ve lo último guardado, pero no se puede cambiar.
- Compartir planes, historial de semanas y otros ingresos (GitHub, Apple).

## Por qué Supabase
Datos de la documentación oficial, revisados el 2026-12-26.

| | Supabase | Firebase (Spark) | Neon |
|---|---|---|---|
| Base gratis | 500 MB, 5 GB de tráfico por mes | 1 GB; 50.000 lecturas y 20.000 escrituras por día | 1 GB por proyecto, 100 horas de cómputo |
| Usuarios activos por mes | 50.000 | 50.000 | 60.000 |
| Proyectos | 2 activos | — | 100 |
| Inactividad | Se pausa tras 7 días con poca actividad | No figura en las páginas revisadas | No se pausa |
| Tipo de base | Postgres (SQL) | Documentos | Postgres (SQL) |
| Ingreso desde el navegador | Sí | Sí | Con el frontend en otro dominio, "coming soon" |

- **Firebase** no obliga a pensar en la pausa, pero guarda documentos: las recetas propias, sus ingredientes y su uso en el plan se consultan mejor con SQL.
- **Neon** tiene mejores límites, pero su ingreso usa cookies que hoy no se pueden compartir de forma segura entre dominios distintos, y la app vive en `vercel.app`.

### Límites que hay que manejar
- **Pausa**: según la documentación, alcanza con unos pocos pedidos a la base por día. Una tarea programada de Vercel los hace (ver "Que no se pause"). Si igual se pausa, Supabase avisa por mail alrededor de una semana antes y se restaura desde el panel hasta 1 año después.
- **Sin copias de seguridad** en el plan gratis: antes de cada cambio de tablas se exportan los datos a mano desde el panel. El archivo no se sube a git.
- **Correo**: el que viene incluido manda 2 mails por hora y solo a miembros del equipo, así que no sirve para usuarios reales. Con SMTP propio el tope inicial es de 30 por hora, y se puede cambiar.

## Datos
El navegador habla directo con Supabase; `/api` queda solo para lo que necesita la clave secreta. Una tabla por tipo de dato, con una fila por elemento: así, si agregás un favorito en el celular y otro en la compu, quedan los dos.

| Tabla | Columnas | Clave primaria |
|---|---|---|
| `perfiles` | `usuario_id`, `sexo`, `edad`, `altura`, `actividad`, `meta`, `reparto` (jsonb), `personas` (1 a 12, por defecto 1), `perfil_omitido` | `usuario_id` |
| `favoritos` | `usuario_id`, `receta_id` (text), `receta` (jsonb), `creado` | `usuario_id, receta_id` |
| `plan` | `usuario_id`, `dia`, `franja`, `receta_id` (text), `orden` | `usuario_id, dia, franja, receta_id` |
| `compras` | `usuario_id`, `clave`, `estado` (`marcada` u `oculta`) | `usuario_id, clave` |
| `pesos` | `usuario_id`, `fecha` (date), `kg` | `usuario_id, fecha` |

- `usuario_id` apunta a `auth.users` con `on delete cascade`: borrar la cuenta borra todo.
- Los campos del perfil pueden estar vacíos: la fila también existe para quien solo cambió `personas` o tocó "Ahora no".
- **El peso no se guarda en `perfiles`**: `perfil.peso` se arma con el registro más reciente de `pesos`. Hoy está en los dos lados y hay que mantenerlos iguales a mano.
- `favoritos.receta` guarda `{ id, title, image, imageType, dishTypes }`, lo que usan las tarjetas. El `id` sigue siendo número, como en localStorage, mientras que en el plan es string.
- `plan.orden` admite decimales: mover una receta cambia una sola fila.
- Las tablas validan días, franjas, valores del perfil, rangos (los mismos de `macros.js`) y largo de los textos.
- El SQL se versiona en `supabase/migraciones/` y se corre desde el panel.

**Funciones de la base** (`security invoker`: corren con los permisos del usuario, no los saltean)
- `importar_datos(datos jsonb)`: sube lo del navegador a una cuenta vacía, todo o nada. Si se corta a la mitad no queda una cuenta a medio llenar, que en el siguiente intento parecería tener datos.
- `reemplazar_plan(plan jsonb, compras jsonb)`: cambia el plan y las compras juntos, todo o nada.

### Preparado para la etapa 4
Una tabla `recetas` con `id` (uuid), `usuario_id`, título, porciones, ingredientes, pasos y macros, con las mismas reglas de acceso. En `plan` y `favoritos`, su `receta_id` será `propia:<uuid>`; por eso la columna es texto. Si llevan foto, hay que borrar los archivos antes que la cuenta: Supabase no deja borrar a un usuario que tiene archivos guardados.

## Seguridad
**Cada usuario ve solo lo suyo**
- RLS activado en todas las tablas, con políticas para `authenticated` que comparan `(select auth.uid()) = usuario_id` al leer, crear, cambiar y borrar.
- Se quitan todos los permisos de `anon` (visitas sin cuenta) y a `authenticated` se le da solo leer, crear, cambiar y borrar. Los permisos van explícitos, porque el valor por defecto cambia según cuándo se creó el proyecto.
- `scripts/probar-rls.mjs` lo comprueba con dos usuarios de prueba: uno no puede leer, crear, cambiar ni borrar nada del otro, y sin sesión no se lee nada.

**Claves**
| Clave | Dónde va | ¿Puede verla el cliente? |
|---|---|---|
| URL del proyecto (`VITE_SUPABASE_URL`) | `.env` y Vercel | Sí |
| Clave publicable `sb_publishable_…` (`VITE_SUPABASE_CLAVE_PUBLICABLE`) | `.env` y Vercel | Sí: está hecha para eso. Lo que protege los datos es RLS |
| Clave secreta `sb_secret_…` (`SUPABASE_CLAVE_SECRETA`) | `.env` y Vercel, sin `VITE_` | **Nunca**: saltea RLS |
| `CRON_SECRET` | Vercel | **Nunca** |
| Secreto de Google y contraseña de aplicación de Gmail | Solo en el panel de Supabase | **Nunca** |
| `SPOONACULAR_KEY`, `DEEPL_KEY` | Como hoy | **Nunca** |

- Vite incluye en el cliente todo lo que empieza con `VITE_`: ninguna clave secreta lleva ese prefijo.
- Se usan las claves nuevas. Las viejas (`anon` y `service_role`) se discontinúan a principios de 2027.
- El usuario carga todas las claves; Claude no las pide ni las escribe.

**Sesión**
- La librería la guarda en localStorage, así que un script ajeno en la página podría robarla. Hoy `ModalReceta.jsx` inserta el HTML de Spoonacular sin limpiar cuando una receta no trae pasos separados. **Pasa a mostrarse como texto** en el PR del ingreso.
- Contraseña de 8 caracteres como mínimo. El control de contraseñas filtradas es de los planes pagos.
- Google entra con el flujo PKCE: los datos de la sesión no viajan en la dirección de la página.

**Datos personales**: el perfil y los pesos son datos de salud. Al crear la cuenta se dice qué se guarda y que se puede borrar todo.

## Ingreso
**Ventana "Entrá a Mealify"** (sobre `Modal.jsx`): "Continuar con Google", email y contraseña, "Entrar", "¿Olvidaste tu contraseña?" y "¿No tenés cuenta? Creá una". Se abre desde "Entrar" en el encabezado, desde las invitaciones, y al tocar ★ o "Agregar al plan" sin cuenta.

- **Crear cuenta**: email y contraseña; llega un código de 6 números que se escribe en la misma ventana.
- **Olvidé mi contraseña**: el mismo código y después la contraseña nueva.
- **Códigos y no links**: algunos correos abren los links solos y los gastan, y un link puede abrirse en otro navegador. Las plantillas de mail se pueden editar porque hay SMTP propio.
- **Mismo mail con Google y con contraseña**: Supabase los une en una sola cuenta. Si alguien entró con Google y después intenta crear una cuenta con ese mail, no le llega nada y Supabase no lo informa, para no revelar qué mails existen. La pantalla del código dice: "¿No te llegó? Puede que ya tengas cuenta: probá con Google o recuperá tu contraseña".
- **Vuelta de Google**: se vuelve directo a la app, sin pasar por la portada. La pantalla de Google muestra la dirección `….supabase.co`; cambiarla requiere un dominio propio.
- **La acción pendiente** (la receta que querías guardar) no se retoma sola: después de entrar hay que tocarla de nuevo.

**Cuenta**: círculo con la inicial y menú con el mail, "Cambiar contraseña" (solo si la cuenta tiene una), "Cerrar sesión" y "Borrar mi cuenta". En celular, esas opciones van al pie del menú lateral, y "Entrar" también.

**Borrar la cuenta**: pide confirmación y llama a `/api/cuenta`, que comprueba la sesión y borra a ese usuario con la clave secreta. El id sale de la sesión, nunca de lo que manda el navegador.

## Sin cuenta
- Buscar y ver el detalle funcionan como hoy.
- Favoritos, Planificador, Lista de compras y Mi progreso muestran un ícono, un título, una frase y "Entrar o crear cuenta".
- Si el dispositivo tiene datos de antes, la invitación lo dice: "Tenés 5 favoritos y un plan guardados acá. Entrá y los pasamos a tu cuenta". Esos datos no se tocan hasta que se entra.
- La bienvenida de los tres pasos ya no aparece al tocar "Empezar ahora": pasa a después de entrar, si la cuenta no tiene perfil ni eligió "Ahora no".

## Guardar y sincronizar
Los componentes no cambian: siguen usando los hooks, que por dentro pasan a hablar con la cuenta.

- **localStorage pasa a ser una copia** de la cuenta, con las mismas claves y la misma forma. Se suma `cuentaLocal`, con el id del dueño de esa copia; si no está, son datos de antes de las cuentas.
- **Al abrir**: se muestra la copia al instante y se pide lo último a la cuenta.
- **Al volver a la app** (cambiar de pestaña, desbloquear el celular): se vuelve a pedir, si no hay cambios guardándose.
- **Al cambiar algo**: se ve enseguida y se manda a la cuenta, en orden. Si falla, se vuelve a lo que hay en la cuenta y se avisa: "No pudimos guardar el cambio. Probá de nuevo".
- **Dos dispositivos a la vez**: como cada elemento es una fila, los cambios sobre cosas distintas se suman. Sobre lo mismo (por ejemplo, la meta) gana el último.
- **Supabase caído o en pausa**: buscar funciona, se ve la copia y los cambios dan aviso.
- **Al cerrar sesión** se borra la copia, por si la compu es compartida. El cache de recetas queda, porque no es personal.

## Migración al entrar
| `cuentaLocal` | Dispositivo | Cuenta | Qué pasa |
|---|---|---|---|
| Es esta cuenta | — | — | Uso normal, sin preguntas |
| Es otra cuenta | — | — | Se borra la copia y se cargan los datos de esta |
| No está | Vacío | — | Se cargan los datos de la cuenta |
| No está | Con datos | Vacía | Se sube todo y se avisa: "Pasamos tus datos a tu cuenta" |
| No está | Con datos | Con datos | Ventana "¿Con qué plan seguimos?". Si solo difieren los favoritos, se suman sin preguntar |

**La ventana** muestra los dos planes con su cantidad de recetas y sus días; viene marcado el de la cuenta. Abajo dice qué queda como en la cuenta y qué se borra del dispositivo.
- Los favoritos del dispositivo se suman a los de la cuenta (decidido el 2026-12-28; antes ganaba la cuenta).
- Si se elige el del dispositivo, reemplaza al de la cuenta y viaja con sus compras marcadas y ocultas.
- Si los planes son iguales o el del dispositivo está vacío, no hay nada que elegir: solo informa qué se borra. Si el de la cuenta está vacío, viene marcado el del dispositivo.
- Cerrarla con × o Escape cancela el ingreso y no borra nada.
- La copia local se reemplaza recién cuando la cuenta confirmó el guardado. Si falla, los datos siguen ahí y se puede reintentar.
- Un perfil viejo sin pesos sube su peso con la fecha de hoy, como ya hace `usePerfil`.

## Que no se pause
`/api/mantener` hace una consulta mínima a la base. En `vercel.json` se programan tres tareas por día en horarios distintos: el plan gratis de Vercel permite 100, cada una como mucho una vez por día. Solo corren en producción y se protegen con `CRON_SECRET`. La documentación de Supabase no da un número exacto de pedidos, así que se controla durante las dos primeras semanas.

## Entornos
- **Un solo proyecto de Supabase** para local, previews y producción, con cuentas de prueba separadas de las reales. Un segundo proyecto también se pausaría y duplica la configuración.
- Se permiten como vuelta del ingreso la dirección de producción, `http://localhost:5173/**` y los previews de este equipo de Vercel.
- `VITE_CUENTAS` prende las cuentas en local y en los previews. En producción queda apagada hasta el último PR: cada merge sale a producción y no tiene que mostrar algo a medias.

## Lo que hace el usuario
Crear los servicios y cargar las claves es tarea del usuario; cada PR trae los pasos.
1. Proyecto en Supabase y claves en `.env` (en las dos compus) y en Vercel.
2. Casilla de Gmail nueva, con verificación en dos pasos y contraseña de aplicación, cargada en Supabase. Google no recomienda estas contraseñas; si algún día hay dominio propio, se pasa a Resend sin tocar código.
3. Credencial de Google Cloud para "Continuar con Google", creada con la casilla nueva.

## Cómo se verifica
- `scripts/probar-rls.mjs` (dos usuarios) y `scripts/probar-cuenta.mjs` (conversión entre localStorage y tablas, y los casos de la migración).
- En el navegador: las dos formas de entrar, código vencido o mal escrito, recuperar la contraseña, dos navegadores con la misma cuenta, sin conexión, cambio de cuenta y borrar la cuenta.
- Teclado y lector de pantalla en las ventanas nuevas, contraste AA y 320, 390, 768, 1024 y 1440px sin scroll horizontal.
- Que el build no tenga la clave secreta: buscar `sb_secret_` en `dist/`.

## Bocetos que faltan
Se eligen con el usuario al empezar el PR que los usa: pasos de código y contraseña nueva, menú lateral en celular con la cuenta, y confirmación para borrar la cuenta.

## Fuentes
- Supabase: [precios](https://supabase.com/pricing), [pausa](https://supabase.com/docs/guides/platform/free-project-pausing), [claves](https://supabase.com/docs/guides/api/api-keys), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [permisos de la API](https://supabase.com/docs/guides/api/securing-your-api), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [contraseñas](https://supabase.com/docs/guides/auth/passwords), [plantillas](https://supabase.com/docs/guides/auth/auth-email-templates), [Google](https://supabase.com/docs/guides/auth/social-login/auth-google), [unión de cuentas](https://supabase.com/docs/guides/auth/auth-identity-linking), [borrar usuarios](https://supabase.com/docs/guides/auth/managing-user-data)
- Firebase: [precios](https://firebase.google.com/pricing), [claves](https://firebase.google.com/docs/projects/api-keys)
- Neon: [planes](https://neon.com/docs/introduction/plans), [estado del ingreso](https://neon.com/docs/auth/roadmap)
- Vercel: [tareas programadas](https://vercel.com/docs/cron-jobs/usage-and-pricing). Gmail: [límites](https://support.google.com/mail/answer/22839), [contraseñas de aplicación](https://support.google.com/accounts/answer/185833)
