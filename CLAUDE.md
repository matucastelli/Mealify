# Mealify

App de recetas + planificador semanal. Portfolio personal.
Deploy: Vercel (push a main = deploy automático a producción).

## Stack
- React 19 + Vite, en JavaScript (sin TypeScript). Estado con hooks propios, sin librería de router ni de estado
- API: Spoonacular, siempre a través de funciones serverless en /api (la key nunca va al cliente)
- Íconos: los de Font Awesome que se usan, en `iconos.css` (con las mismas clases; para sumar uno, su SVG va ahí y `scripts/probar-iconos.mjs` avisa si falta). Tipografía: Poppins en toda la app (los controles la heredan con `font-family: inherit`)
- Estilos: style.css global (se importa en src/main.jsx); los componentes usan las mismas clases/IDs que la versión vanilla
- Cuentas: Supabase (`@supabase/supabase-js`), con Google o email. Se prenden con `VITE_CUENTAS=si`; apagadas, la app guarda todo solo en el dispositivo
- Persistencia: la cuenta (tablas en `supabase/migraciones/`) y localStorage, que es una copia (favoritos, planes y comprasPorSemana por semana (tildado, limpiado y lo que falta de "Seguro ya tenés"), agregadosPorSemana (lo que se suma a mano a Compras, "Lo tuyo"; en la lista su clave empieza con "tuyo:"), pasillosPlegados, vistaPlan y busquedasRecientes (solo del dispositivo), personas, perfil, perfilOmitido, pesos, alergias, cuentaLocal = dueño de la copia, sesionCuenta = sesión, baseCuenta = lo último que se sabe que tiene la cuenta, mientras hay cambios hechos sin conexión que faltan subir, recetasConocidas = nombre, foto y calorías de lo agregado al plan, por si el detalle no carga); sessionStorage (pendiente). Siempre a través de src/lib/almacen.js, nunca directo: si está bloqueado o lleno sigue en memoria y avisa, y lo dañado se aparta en `danado:<clave>` y se lee como vacío (con cuenta, ese vacío no se manda)

## Estructura
- src/App.jsx: estado de la app (sección activa, búsqueda, modales) y conexión entre componentes
- src/components/: Landing, Header, Buscar, Buscador (el campo y las últimas búsquedas), RecetaCard (y TarjetaPorLlegar, su forma vacía mientras se busca), Favoritos, Planificador (drag & drop nativo), ListaCompras, modales, PlanPortada (el plan de la portada, que se puede tocar), Ejemplo (Plan y Compras sin cuenta), ImagenReceta (foto en la medida en que se ve, con recuadro de reemplazo si no carga), Aparte (`cargarAparte`: baja una sección o una ventana cuando hace falta, con "Cargando…" y "Reintentar"), ventanas.js y ventanasCuenta.js (las ventanas que se bajan juntas; una ventana nueva se suma ahí), SinConexion (el aviso gris debajo del encabezado), LimiteDeError (lo que se ve si algo falla al dibujar), EnlacesPie (contacto, privacidad y créditos, al pie de la portada y de cada sección), ComoFunciona (el enlace "¿Cómo funciona?" de Compras y Mi progreso, y su ventana), FranjaAlergias (avisa qué se filtró por las alergias y dónde no se filtra), PorcionesPlan (cuántas porciones de cada comida del plan come quien usa la app), Estrella (★ vacía o llena), DestinoElegido ("Eligiendo para…", en Buscar y Favoritos, y cómo seguir después de agregar), ModalRepetir (una comida del plan en varios días), VariosDias (marcar varios días de una semana, en ModalRepetir y ModalAsignar)
- src/hooks/: useFavoritos, usePlanSemanal, useCompras (envuelven storage.js), useRecetasDetalle (cache compartido de detalles), useNavegacion (sección, búsqueda y receta abierta en la dirección, botón Atrás y hasta dónde se había bajado, con la History API), useBusqueda (las recetas de Buscar: las pide cuando cambia lo elegido y las guarda en memoria), useEsMovil (menos de 768px), useConexion (si hay internet), useSeEsconde (el encabezado del celular se va al bajar y vuelve al subir)
- Planificador.jsx: en el celular se ve un día por vez o la semana en resumen ("Día" y "Semana"); en tablet, tarjetas; en la compu (ancha y con mouse, `usePlanEnTabla`), un día por renglón
- Las ventanas (Modal.jsx): en el celular, hojas que suben desde abajo; en la compu, en el medio, con su ancho en `--ancho`
- Color: el naranja es para títulos, barras y lo que se toca o está elegido; las cantidades van en negro y los íconos de adorno en gris (#595959). Letra de 13px como mínimo
- Header.jsx: en el celular las secciones van en una barra fija abajo; en escritorio, arriba. Nombres cortos e íconos en ruta.js
- src/lib/semana.js: las semanas contra el calendario y comida que se propone para cada receta. Una semana se nombra con la fecha local de su lunes ("AAAA-MM-DD", nunca con toISOString) y una comida es { semana, dia, franja }. src/hooks/useSemana.js: la que se ve, en el plan y en las compras; SelectorSemana y ModalCalendario la cambian
- src/lib/alergias.js y filtros.js: las alergias propias (Mi progreso, van a la cuenta y se sacan de todas las búsquedas) y los filtros de Buscar: tiempo, tipo de comida, dieta, ingredientes y alergias (no se guardan ni van en la dirección; una alergia que no está en la lista se escribe y es "otra:kiwi": se saca como ingrediente; `alergias: null` es "las propias"). Los valores se repiten en `api/_lib/dietas.js` y en el SQL. Un filtro que no se puede aplicar da error: nunca se ignora en silencio
- src/lib/simples.js: comidas sin receta para desayuno, merienda y colaciones (una banana), cada una con su fuente; ModalSimple las muestra. En el plan llevan id "simple:…" y sus valores en `simple`; no son recetas: antes de pedir o abrir una, `esSimple(id)`. Si un valor no se puede confirmar en una fuente, no se suma a la lista
- src/lib/ejemplo.js: el plan de ejemplo de la portada y de Plan y Compras sin cuenta. De Spoonacular lleva solo el id (sus términos no dejan guardar lo demás): los nombres, las cantidades y las calorías son nuestros
- docs/bocetos/: opciones de diseño de la etapa C y cuál se eligió, por si se quiere cambiar
- Cuentas: src/hooks/useSesion.js y useSincronizacion.js; src/lib/supabase.js (baja la librería solo si hace falta, con `obtenerSupabase()`; nunca importar `@supabase/supabase-js` ni clienteSupabase.js directo desde la app), cuenta.js (ingreso), google.js (ida a Google y vuelta directa a Mealify, sin pasar por Supabase; la dirección de vuelta tiene que estar en Google Cloud), datosCuenta.js (localStorage ↔ tablas), nube.js (pedidos), sincronizar.js y migracion.js (datos de antes de la cuenta)
- src/lib/: api.js (llamadas a /api/*), storage.js (localStorage), listaCompras.js (agrupa ingredientes), ingredientes.js (limpia y traduce sus nombres, junta sinónimos y dice cuáles se suelen tener en casa), textoReceta.js (gramos, palabras de Argentina y voseo en las recetas), cantidades.js (cambia las cantidades de un ingrediente para otras porciones), paquetes.js (cantidad → paquete a comprar), porciones.js (las que se pueden elegir, de ½ a 3 de medio en medio y hasta 12, las que hay que cocinar para todos, y las de la receta abierta, de 1 a 144), traducciones.js (pasillos y categorías en español), constantes.js (días/franjas), ruta.js (dirección y título de cada sección, búsqueda y receta), pendiente.js (lo que se quiso hacer sin cuenta, para retomarlo al entrar), errores.js (lleva el foco al primer campo con error), foco.js (a dónde va el foco al cambiar de sección o mover una receta), textos.js ("a, b y c"), ventanas.js (las ventanas abiertas, para que Atrás las cierre y la página de atrás no se mueva)
- api/buscar.js, api/detalle.js: funciones serverless (proxy a Spoonacular); api/_lib/macros.js saca los macros de la nutrición de Spoonacular; api/_lib/mock.js cachea respuestas en mocks/ fuera de producción; api/_lib/registrarError.js anota los errores sin la clave, en los registros de Vercel y en la tabla `errores` (anotarError.js); hay que esperarla con `await`; api/_lib/dietas.js separa la dieta de la búsqueda ("pollo sin TACC") y pasa los filtros elegidos (alergias, dieta, ingredientes, tiempo, tipo de comida) a los de Spoonacular; api/_lib/traducir.js pasa la búsqueda a inglés (diccionario y, si hace falta, DeepL); api/_lib/traducirReceta.js traduce las recetas al español con DeepL (título, ingredientes y pasos; `name` queda en inglés y la traducción va en `nombreEs`), así /api devuelve todo en español
- api/error.js: recibe los errores del navegador (src/lib/avisarError.js), sin nada que diga de quién son. Con las caídas, llegan por mail desde el repositorio `mealify-copia` (ver supabase/README.md)
- api/cuenta.js: borra la cuenta de la sesión (DELETE); api/mantener.js: consulta diaria para que Supabase no pause el proyecto; api/_lib/supabase.js: cliente con la clave secreta
- privacidad.html y terminos.html: privacidad y términos de uso, aparte de la app (entradas propias de Vite). Si cambia qué datos se guardan o a quién se mandan, actualizar privacidad.html y su fecha
- supabase/: SQL, plantillas de mail y configuración del panel (ver supabase/README.md). Las copias de seguridad se hacen en otro repositorio, privado (`mealify-copia`); al sumar una tabla hay que sumarla ahí. scripts/probar-*.mjs: pruebas
- vite.config.js: plugin `api-local` que monta los handlers de /api en el dev server (mismo código que producción) y `sinConexion`, que arma `/sw.js` en el build con la versión y la lista de archivos
- src/sin-conexion.js: el service worker (solo en el build). Guarda la app y las letras, nunca /api, las fotos ni la cuenta. Las páginas se piden primero a internet, así una versión nueva se ve al recargar
- Letra grande: medidas en rem o em; se prueba con la letra del navegador al 200 % a 320, 390, 768 y 1366 px

## Comandos
- Local: npm run dev (necesita SPOONACULAR_KEY en .env; DEEPL_KEY es opcional: sin ella la búsqueda solo traduce con el diccionario y las recetas quedan en inglés; para las cuentas, VITE_CUENTAS=si, VITE_SUPABASE_URL, VITE_SUPABASE_CLAVE_PUBLICABLE y SUPABASE_CLAVE_SECRETA)
- Build: npm run build
- Deploy: push a main

## Dos computadoras
El proyecto se trabaja en dos computadoras, que tienen que tener siempre la misma versión.
El estado del trabajo (qué está hecho, qué sigue, decisiones) vive en `docs/PROGRESO.md` y lo mantiene la skill `progreso-proyecto` (`.claude/skills/`): usala al empezar, después de cada avance y al cerrar.
- Al empezar: `git fetch` y `git status`. Si la rama está atrasada respecto de GitHub, hacer `git pull` antes de tocar nada.
- Al terminar: no dejar commits sin subir. Hacer push de la rama de trabajo, aunque el trabajo no esté terminado.
- Los mocks nuevos de `mocks/` se suben solo si el usuario lo confirma: antes de commitearlos, preguntar (sirven para que la otra compu no gaste cuota de Spoonacular pidiendo lo mismo).
- Después de un `npm install` que cambie dependencias, commitear `package.json` y `package-lock.json`; en la otra compu, correr `npm install` después del pull.
- `.env` (SPOONACULAR_KEY, DEEPL_KEY, VITE_CUENTAS y las de Supabase) y `.claude/settings.local.json` no se suben a git: hay que tenerlos en ambas compus por separado.
- Si `npm run dev` está corriendo mientras se cambia de rama o se hace pull, reiniciarlo (el plugin de /api puede quedar en mal estado).
- Después de cambiar un valor del `.env`, reiniciar `npm run dev` a mano (Ctrl+C): el reinicio automático de Vite conserva el valor viejo.

## Reglas
- Commits y PRs sin atribución a Claude: nada de `Co-Authored-By: Claude` ni "Generated with Claude Code"
- Nunca exponer la API key en código del cliente ni commitearla. La única clave que puede ir al cliente es la publicable de Supabase; la secreta nunca lleva `VITE_` (el identificador del cliente de Google, en google.js, no es una clave)
- El plan guarda { id, porciones } con el id como string; no cambiar las claves ni la forma de los datos en localStorage sin migrarlos
- No usar `vercel dev` (crashea en Windows, bug conocido de la herramienta)
- Nombres de variables y funciones en español, camelCase
- No agregar librerías ni frameworks sin preguntar
- Antes de cualquier decisión de diseño (cómo se ve o se acomoda algo), mostrar opciones en bocetos visuales y decidir con el usuario; no aplicar un diseño sin que lo haya elegido
- No tocar la carpeta .vercel/
