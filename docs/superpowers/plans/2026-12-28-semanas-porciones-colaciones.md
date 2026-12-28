# Semanas, porciones y colaciones: plan de implementación

> **Para quien lo ejecute:** se hace en la misma sesión, tarea por tarea (skill `executing-plans`). Los pasos usan casillas (`- [ ]`).

**Objetivo:** que el plan sirva semana tras semana: calendario, merienda y colaciones, porciones, y recetas con las cantidades propias.

**Arquitectura:** el plan guarda todas las semanas, cada una identificada por la fecha de su lunes. Los componentes siguen recibiendo el plan de una sola semana, la elegida. En la cuenta, cada fila del plan y de las compras suma su semana.

**Tecnología:** React 19 + Vite, JavaScript, Supabase (Postgres con RLS), pruebas con node y `assert`.

**Diseño:** `docs/superpowers/specs/2026-12-28-semanas-porciones-colaciones-design.md` (aprobado el 2026-12-28).

## Reglas para todo
- Sin librerías nuevas. Nombres en español, camelCase. Commits y PRs sin atribución a Claude.
- Un PR por parte, desde `mejoras-critica`. El usuario prueba cada una antes de su PR, aprueba crearlo y lo mergea con "Create a merge commit".
- Cada merge sale a producción con las cuentas apagadas: todo anda con `VITE_CUENTAS` prendida y apagada.
- Los ids del plan son texto. Las fechas se arman con la hora local, nunca con `toISOString`.
- Porciones: ½ y de 1 a 12, solo de quien usa la app. Botones de 44 px de alto como mínimo en el celular.
- Lo que se ve sale de los bocetos elegidos: `docs/bocetos/prototipo-semanas-porciones.html`, 16 A, 17 A y 19 A.
- Los mocks nuevos no se suben. `.env` y claves, nunca.
- **Antes de cada commit:** todas las `scripts/probar-*.mjs` sin red (en paralelo), `npm run build` con y sin cuentas, y recorrido en 320, 390 y 1280 px, con teclado y con Atrás.

## Casos que hay que cuidar
Los que más pueden molestar y son fáciles de pasar por alto. Cada uno tiene su prueba en la tarea indicada.
1. **La app queda abierta del domingo al lunes:** al volver, se ve la semana nueva y lo que se agrega va ahí, no a la que terminó (1.1 y 1.4).
2. **Se actualiza con el plan cargado y cosas tildadas:** todo aparece en "Esta semana"; con una pestaña vieja abierta, no se pisa lo nuevo (1.2).
3. **Más de 1.000 filas en la cuenta:** llegan todas; ninguna semana se borra (1.3).
4. **Tocar + cinco veces seguidas con algo ya comprado:** hay un solo aviso, y "Deshacer" lo deja como estaba (1.5 y 3.2).
5. **Una comida o una cantidad que esta versión no conoce** (otro dispositivo más nuevo): se ignora ese dato, la pantalla no se rompe y no se borra de la cuenta (1.3).

---

# Parte 1: semanas

## 1.1. Fechas
**Archivos:** `src/lib/semana.js`, `scripts/probar-semana.mjs`.

**Produce** (una `semana` es siempre el texto `"AAAA-MM-DD"` de su lunes):
- `claveDeSemana(fecha = new Date())` → semana
- `sumarSemanas(semana, cantidad)` → semana
- `fechasDeLaSemana(semana)` → `[{ valor, nombre, fecha: Date }]` (antes recibía una fecha)
- `nombreDeSemana(semana, actual)` → "Esta semana" | "Semana pasada" | "Semana que viene" | "Semana anterior" | "Más adelante"
- `rangoDeSemana(semana)` → "28 dic al 3 ene" (reemplaza a `describirSemana`)
- `semanasDelMes(anio, mes)` → semanas que se dibujan en ese mes
- `describirDia(semana, dia, actual)` → "Lunes", o "Lunes 4 de enero" si no es la actual
- `diaDeHoy` y `sugerirFranja` no cambian

- [x] Pruebas:
```js
assert.equal(claveDeSemana(new Date(2027, 0, 3, 23, 59)), "2026-12-28");   // domingo a la noche
assert.equal(claveDeSemana(new Date(2027, 0, 4, 0, 1)), "2027-01-04");     // lunes recién empezado
assert.equal(sumarSemanas("2026-12-28", 1), "2027-01-04");
assert.equal(sumarSemanas("2026-03-02", -1), "2026-02-23");
assert.equal(rangoDeSemana("2026-12-28"), "28 dic al 3 ene");
assert.equal(nombreDeSemana("2026-12-14", "2026-12-28"), "Semana anterior");
assert.deepEqual(semanasDelMes(2026, 11), ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
```
  Además, sumar 104 semanas de a una da siempre lunes, corriendo con `TZ=America/New_York` (tiene cambio de hora) y con `TZ=America/Argentina/Buenos_Aires`.
- [x] Verlas fallar, programar, verlas pasar.

## 1.2. Lo guardado en el dispositivo
**Archivos:** `src/lib/storage.js`, `src/lib/constantes.js`, `scripts/probar-semana.mjs`, `scripts/probar-plan.mjs`.

**Produce:**
- `FRANJAS` suma `{ valor: "merienda", nombre: "Merienda", conArticulo: "la merienda", icono: "fa-cookie-bite" }` antes de la cena y `{ valor: "colaciones", nombre: "Colaciones", icono: "fa-apple-whole", opcional: true }` al final. Hasta la parte 2, la pantalla, `sugerirFranja` y las `vacias` de `macrosDelDia` usan `FRANJAS_VISIBLES` (las tres de hoy): si no, todos los días figurarían sin merienda.
- `Item` = `{ id: string, porciones: number, simple?: { nombre, calorias, proteinas, grasas, carbohidratos } }`
- `getPlanes()` → `{ [semana]: plan }`; `getPlan(semana)` → plan (vacío si no hay); `guardarPlan(semana, plan)` (si queda vacío, saca la semana)
- `asignarReceta(item, semana, dia, franja)`, `eliminarReceta(id, semana, dia, franja)`, `insertarReceta(item, semana, dia, franja, indice)`, `moverReceta(id, semana, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indice?)`: devuelven lo mismo que hoy
- `getCompras(semana)` → `{ marcadas, ocultas }`; `guardarCompras(semana, { marcadas, ocultas })`; `toggleCompra`, `ocultarComprasMarcadas`, `mostrarCompras` y `restaurarCompras` reciben la semana primero
- `pasarAPlanesPorSemana(hoy = new Date())`: corre al cargar el módulo y antes de leer
- `leerDatosLocales()` y `escribirDatosLocales()` usan `planes` y `compras` (`{ [semana]: { marcadas, ocultas } }`) en lugar de `plan`, `marcadas` y `ocultas`

**Decisiones:** claves nuevas `planes` y `comprasPorSemana`. Al leer se completan las comidas que falten y se corrigen porciones inválidas a 1. `borrarDatosLocales` borra las viejas y las nuevas.

- [x] Pruebas: un plan viejo `{ lunes: { almuerzo: ["1"] … } }` con `comprasMarcadas: ["chicken"]` queda en la semana de hoy con `porciones: 1`, y no quedan las claves viejas; repetirlo no cambia nada; si ya existe `planes`, un `plan` viejo se ignora; vaciar una semana no toca otra; una receta con `porciones: "abc"` se lee como 1.
- [x] Verlas fallar, programar, verlas pasar.

## 1.3. La cuenta
**Archivos:** nuevo `supabase/migraciones/002_semanas.sql`; `src/lib/datosCuenta.js`, `src/lib/nube.js`, `src/lib/migracion.js`, `src/components/ModalMigracion.jsx`, `supabase/README.md`; pruebas `probar-cuenta`, `probar-nube`, `probar-rls`, `probar-borrar`.

**SQL** (una transacción, como la 001):
- `plan`: `semana date not null check (extract(isodow from semana) = 1 and semana between '2020-01-01' and '2100-01-01')`; `porciones numeric(3,1) not null default 1 check (porciones = 0.5 or (porciones between 1 and 12 and porciones = trunc(porciones)))`; `simple jsonb check (simple is null or length(simple::text) <= 500)`; franja con `merienda` y `colaciones`; `receta_id ~ '^([0-9]{1,12}|propia:[0-9a-f-]{36}|simple:[a-z0-9-]{1,40})$'`; clave `(usuario_id, semana, dia, franja, receta_id)`.
- `compras`: la misma `semana`; clave `(usuario_id, semana, clave)`.
- Lo que ya hay recibe `date_trunc('week', now() at time zone 'America/Argentina/Buenos_Aires')::date`. Después no queda valor por defecto para `semana`.
- `create or replace` de `importar_datos(jsonb)` y `reemplazar_plan(jsonb, jsonb)` con las columnas nuevas. `reemplazar_plan` borra solo las semanas que aparecen en lo que recibe. Se repiten los permisos de la 001.

**Interfaces:**
- `TABLAS.plan`: clave `["semana", "dia", "franja", "receta_id"]`, columnas más `orden`, `porciones`, `simple`. `TABLAS.compras`: clave `["semana", "clave"]`. El `orden` de cada tabla termina con toda su clave, para paginar sin repetir ni saltear.
- `simple` se rearma siempre con las propiedades en el mismo orden, como `reparto`.
- `filasDesdeLocal(datos, previas)` agrupa `previas.plan` una sola vez en un `Map`. Las filas de `previas` con una franja desconocida se conservan tal cual: así no se borran de la cuenta.
- `nube.traer` pide con `.range()` de a 1.000 hasta recibir menos.
- `nube.guardar` separa las filas de "poner" por las columnas que traen.
- `migracion.js`: `compararSemanas(dispositivo, cuenta)` → `{ soloDispositivo: [semana], distintas: [semana] }`. `decidirMigracion` pregunta solo si hay `distintas`. Las de `soloDispositivo` se suman siempre, junto con los favoritos. `describirPlan(filas)` → `{ recetas, dias }` con una semana o `{ recetas, semanas }` con varias; la ventana muestra "23 recetas · 3 semanas".

- [x] Pruebas sin red (cliente simulado en `probar-cuenta`):
```js
// ida y vuelta con dos semanas, porciones y algo simple
assert.deepEqual(localDesdeFilas(filasDesdeLocal(datos)), datos);
// una receta nueva y otra movida a la vez: dos pedidos, y a la movida no se le mandan porciones
assert.deepEqual(pedidos.map(p => Object.keys(p[0]).includes("porciones")).sort(), [false, true]);
// 2.350 filas: tres pedidos, y llegan todas
assert.equal((await nube.traer("ana")).plan.length, 2350);
// una fila con franja "sobremesa" no genera ningún cambio
assert.deepEqual(diferencias(filas, filasDesdeLocal(localDesdeFilas(filas), filas)), []);
```
  Migración: semanas distintas en cada lado → no pregunta y quedan las dos; la misma semana distinta → pregunta, y elegir "dispositivo" no toca las otras semanas de la cuenta.
- [x] Verlas fallar, programar, verlas pasar.
- [x] Actualizar el servidor simulado local (fuera del repo) para la semana y las columnas nuevas.
- [x] **Usuario:** exportar los datos desde el panel, correr `002_semanas.sql` y avisar.
- [x] Contra Supabase: `probar-rls`, `probar-nube` y `probar-borrar`, con la semana en sus filas y un caso de más de 1.000 filas.

## 1.4. Elegir la semana
**Archivos:** nuevos `src/hooks/useSemana.js`, `src/components/SelectorSemana.jsx`, `src/components/ModalCalendario.jsx`; `src/hooks/usePlanSemanal.js`, `src/App.jsx`, `Planificador.jsx`, `ModalAsignar.jsx`, `DestinoElegido.jsx`, `ModalVaciarPlan.jsx`, `InvitacionCuenta.jsx`, `style.css`.

**Interfaces:**
- `useSemana()` → `{ semana, actual, elegir(semana), volver() }`. Al volver a la app (`visibilitychange`) recalcula `actual`; si se estaba viendo la que era actual, pasa a la nueva. Lo decide la función pura `semanaAlVolver({ elegida, actualAnterior, actualNueva })` de `semana.js`.
- `usePlanSemanal(semana)` → lo de hoy sobre esa semana, más `planes`. `asignar(item, dia, franja, enSemana = semana)`.
- `SelectorSemana({ semana, actual, onCambiar, onAbrirCalendario })`: sin `onAbrirCalendario`, la fecha es texto. La flecha derecha se frena a las 52 semanas.
- `ModalCalendario({ semana, actual, planes, paraCopiar, onElegir(semana, dia), onCerrar })`, sobre `Modal`.
- Destinos (`destinoBusqueda`, `seleccionAsignar`, `franjaParaAgregar`) suman `semana`. "Mover" y "Repetir" quedan en la semana que se ve.

- [x] Prueba: `semanaAlVolver` pasa a la nueva si se veía la actual, y no se mueve si se veía otra.
- [x] Plan: selector debajo del título, punto en la tira de días, "Volver a esta semana", "Vaciar esta semana". La etiqueta "Hoy" solo en la semana actual.
- [x] Semana vacía: "Copiar la anterior (N recetas)" con `ultimaSemanaConRecetas(planes, semana)` y "Elegir otra semana para copiar". Si no hay ninguna para copiar, queda como hoy. Copiar limpia las compras de la semana de destino; "Deshacer" devuelve plan y compras.
- [x] "Agregar al plan": selector sin calendario arriba de los días. "Ver plan" abre esa semana y ese día.
- [x] Textos con fecha en los avisos y en "Eligiendo para…" si no es la semana actual (`describirDia`).

## 1.5. Compras por semana
**Archivos:** `src/hooks/useCompras.js`, `src/lib/listaCompras.js`, `ListaCompras.jsx`, `App.jsx`, `scripts/probar-compras.mjs`.

**Interfaces:**
- `useCompras(usuarioId, semana)`.
- `revisarComprados({ ingredientes, marcadas, ocultas, comprado })` → `{ comprado, faltan, alcanzan }`. `comprado` es un `Map` de clave → `{ totales, comprar, estado }`: cuánto se había comprado. Alcanza si ningún total nuevo lo supera o si se compra el mismo paquete. Reemplaza a la versión por personas.
- Se revisa cada vez que cambian los ingredientes de la semana que se ve, con todas sus recetas cargadas y ninguna fallida. Lo tildado que no estaba anotado se anota con la cantidad de ese momento. Se guarda un `comprado` por semana mientras la app está abierta.
- `volverAMostrarIngredientes` queda solo para cuando se agrega una receta a una semana que no se está viendo.

- [x] Pruebas:
```js
// 200 g comprados y ahora hacen falta 400 g: falta; de vuelta a 200 g: alcanza
// 900 g y 1.000 g se compran en el mismo paquete: no falta
// revisar dos veces seguidas no cambia nada
// lo tildado en una semana no aparece tildado en otra
```
- [x] Selector con calendario arriba de la lista. El aviso y "Deshacer" siguen iguales, con un solo aviso aunque se toque varias veces.

## 1.6. Cierre de la parte 1
- [x] `privacidad.html`: se guardan todas las semanas del plan, sus porciones y las colaciones, hasta que se borren o se elimine la cuenta. Fecha nueva. Ya describe las partes 2 y 3.
- [x] `CLAUDE.md` (persistencia, estructura), `README.md`, `docs/PROGRESO.md`.
- [x] Pruebas, builds y recorridos de "Reglas para todo". Commit `feat: planificar por semanas con calendario`, push, prueba del usuario y PR.

---

# Parte 2: merienda, colaciones y cosas simples

## 2.1. La lista y las cuentas
**Archivos:** nuevo `src/lib/simples.js`; `src/lib/macros.js`, `src/lib/semana.js`, `src/lib/listaCompras.js`; prueba nueva `scripts/probar-simples.mjs`, y `probar-macros`, `probar-semana`.

**Interfaces:**
- `SIMPLES` = `[{ clave, nombre, calorias, proteinas, grasas, carbohidratos, fuente }]`, unas 40, por porción. El nombre dice la porción cuando hace falta ("2 tostadas con queso", "Puñado de almendras").
- `buscarSimples(texto)`: sin distinguir tildes ni mayúsculas.
- `crearSimple(clave)` y `crearSimpleEscrito({ nombre, calorias })` → `Item`. `validarSimple({ nombre, calorias })` → `{ valores, errores }`: nombre de 1 a 60 letras; calorías vacías o enteras de 0 a 3.000.
- `esSimple(id)`.
- `macrosDelDia(dia, recetas)` suma los simples. `sinDatos` cuenta también los que no tienen calorías; `sinMacros` lista los nombres con calorías y sin macros. Las franjas `opcional` no van a `vacias`.
- `sugerirFranja`: merienda para `snack` y `dessert`; colaciones nunca.

**Decisión:** los valores salen de USDA FoodData Central (dominio público) y, para lo argentino, de las tablas de la Universidad de Luján (ArgenFoods). Si un valor no se puede confirmar en una fuente, esa comida no entra.

- [x] Pruebas: cada simple tiene clave única y válida para la base, fuente, y calorías a no más de 15 % de `4·P + 9·G + 4·C`; buscar "banana" y "BANÁNA" da lo mismo; un día completo sin colaciones da `completo: true`; sin merienda da `vacias: ["merienda"]`; un simple no aparece en la lista de compras.
- [x] Verlas fallar, programar, verlas pasar.

## 2.2. En pantalla
**Archivos:** nuevo `src/components/ModalSimple.jsx`; `Planificador.jsx`, `ModalElegirReceta.jsx`, `ModalAsignar.jsx`, `App.jsx`, `constantes.js` (se saca `FRANJAS_VISIBLES`), `style.css`.

- [x] Plan: merienda como las demás comidas; colaciones abajo, sin hueco, con "+ Agregar colación". Tarjeta simple: ícono en lugar de foto, sin botón para abrirla, con Repetir, Mover y Quitar.
- [x] `ModalSimple({ destino, onElegir(item), onElegirReceta, onCerrar })`: buscador, lista, "Escribir otra" (formulario en la misma ventana, con los errores al pie de cada campo) y "Elegir una receta". Se abre desde "+ Agregar" de desayuno, merienda y colaciones, y desde "Cargar algo simple" en las otras comidas.
- [x] Si ya está en esa comida: "Banana ya está en Lunes · Merienda." (desde la parte 3 suma "Podés cambiar las porciones.").
- [x] Textos: "1 comida sin datos" en lugar de "1 receta sin datos" si es algo simple; "Sin contar proteínas, grasas ni carbohidratos de Medialuna".
- [x] Computadora: fila de merienda y fila de colaciones en la grilla, y arrastrar entre todas.
- [x] Cierre como en 1.6. Commit `feat: sumar merienda y colaciones al plan`.

---

# Parte 3: porciones

## 3.1. Las cuentas
**Archivos:** `src/lib/porciones.js`, `src/lib/macros.js`, `src/lib/listaCompras.js`, `src/lib/storage.js`, `usePlanSemanal.js`; `probar-macros`, `probar-compras`, `probar-plan`.

**Interfaces:**
- `PASOS_PORCIONES` = `[0.5, 1, 2, …, 12]`; `siguientePorcion(porciones, paso)` → número o `null` en los límites; `textoPorciones(porciones)` → "½ porción" | "1 porción" | "6 porciones".
- `cambiarPorciones(id, semana, dia, franja, porciones)` en `storage.js` y en `usePlanSemanal`.
- `macrosDelDia` multiplica por las porciones y redondea al final, no en cada comida.
- `porcionesEnElPlan(plan)` → `Map` de id → las porciones de cada comida, `[1, 2]`; `armarListaCompras` usa cuántas son para el "×2" del texto.
- `porcionesACocinar(porciones, personas, calorias)` → lo propio más 1 por cada uno de los demás, o lo mismo para todos si `esPorcionChica(porciones, calorias)` (3 o más, de menos de 200 kcal).

- [x] Pruebas: 6 porciones de 135 kcal dan 810; 6 porciones para 2 personas son 7, o 12 si son chicas; la misma receta con ½ el lunes y 2 el jueves suma 2,5; mover y repetir conservan las porciones; `siguientePorcion(12, 1)` y `siguientePorcion(0.5, -1)` dan `null`.
- [x] Verlas fallar, programar, verlas pasar.

## 3.2. En pantalla
**Archivos:** nuevo `src/components/PorcionesPlan.jsx`; `Planificador.jsx`, `ListaCompras.jsx`, `App.jsx`, `style.css`.

- [x] `PorcionesPlan({ porciones, nombre, abierto, onAbrir, onCerrar, onCambiar })`: la etiqueta y, abierta, "¿Cuánto comés vos?" con − y +, y abajo el aviso de porción chica. Una sola abierta a la vez. Se cierra al tocar afuera o con Escape, y el foco vuelve a la etiqueta. El número se anuncia a los lectores de pantalla. En los límites, el botón queda `aria-disabled`.
- [x] Tocar la etiqueta o los botones no empieza un arrastre.
- [x] Hasta la parte 4, el aviso provisorio de la receta (`avisoPorciones`) recibe `porcionesACocinar(…)`, para no contradecir a la lista.
- [x] "Una porción de cada receta por persona" en la lista pasa a "Con las porciones de tu plan" y, con más de una persona, "Vos, lo de tu plan. El resto, una porción común".
- [x] Recorrido: subir de 1 a 6 con los ingredientes tildados muestra un solo aviso; "Deshacer" vuelve a tildarlos; bajar a 1 los tilda solo.
- [x] Cierre como en 1.6 (PR #39). Commit `feat: elegir las porciones de cada comida`.

---

# Parte 4: receta con tus cantidades

## 4.1. Cambiar las cantidades del texto
**Archivos:** nuevo `src/lib/cantidades.js`; `src/lib/textoReceta.js` (exporta `NUMERO` y `leerNumero`); prueba nueva `scripts/probar-cantidades.mjs`.

**Produce:** `escalarIngrediente(texto, factor)` → texto. Con factor 1 devuelve el mismo texto, sin tocar nada.

- [x] Pruebas:
```js
const casos = [
    ["2 huevos", 0.5, "1 huevo"],
    ["1/4 de taza de miel", 2, "½ taza de miel"],
    ["2 cucharadas de aceite", 0.5, "1 cucharada de aceite"],
    ["1 cucharada de maicena", 2, "2 cucharadas de maicena"],
    ["De 2 a 3 cucharadas de cebollas de verdeo picadas", 2, "De 4 a 6 cucharadas de cebollas de verdeo picadas"],
    ["aproximadamente 2 tazas de floretes de coliflor", 0.5, "aproximadamente 1 taza de floretes de coliflor"],
    ["430 g de trozos de ananá", 0.5, "215 g de trozos de ananá"],
    ["1 lata (400 g) de tomates", 2, "2 latas (400 g) de tomates"],
    ["2 tazas (300 g) de harina", 0.5, "1 taza (150 g) de harina"],
    ["2/3 de taza de agua (para 2 tandas de cocción)", 0.5, "⅓ taza de agua (para 2 tandas de cocción)"],
    ["Pimienta al gusto", 2, "Pimienta al gusto"],
    ["un par de pizcas de ají molido, opcional", 2, "un par de pizcas de ají molido, opcional"],
];
```
  Y con todos los ingredientes de `mocks/`, para factores ¼, ½, 1, 2 y 3: ninguno queda con "0", "NaN" ni "1" seguido de una medida en plural.
- [x] Verlas fallar, programar, verlas pasar. Leer a ojo la lista completa de `mocks/` a la mitad y al doble, y sumar a las pruebas lo que quede raro.

## 4.2. En la receta
**Archivos:** `ModalReceta.jsx`, `App.jsx`, `style.css`; se saca `avisoPorciones` de `porciones.js` y sus pruebas.

- [x] `ModalReceta` recibe `porcionesIniciales`: desde el plan, `porcionesACocinar(…)`; si no, lo que rinde. Cambian de a 1, de 1 a 144; ½ baja o sube a 1. Cada vez que se abre, empieza de nuevo.
- [x] − "2 porciones" + al lado de "Ingredientes". Sin `servings`, no aparecen.
- [x] Si no es la cantidad original, antes de los pasos: "Los pasos mencionan las cantidades originales, para 4 porciones."
- [x] Cierre como en 1.6 (PR #40). Commit `feat: ver la receta con tus cantidades`.

---

# Al terminar
- [ ] El usuario usa la app unos días con las cuatro partes.
- [ ] Prender las cuentas con "Lanzamiento" de `supabase/README.md`.
