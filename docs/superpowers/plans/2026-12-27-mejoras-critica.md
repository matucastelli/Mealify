# Mejoras de la crítica: plan de implementación

> Armado el 2026-12-27 a partir de la crítica de toda la app (22/40, 50 hallazgos): `.impeccable/critique/2026-12-27T17-41-48Z__index-html.md`. Cada hallazgo (F1 a F50) está explicado ahí, con su evidencia y su lugar en el código.

**Objetivo:** resolver los 50 hallazgos: primero los 7 graves, después lo que conviene tener antes de abrir las cuentas, y al final las mejoras de cada pantalla.

**Forma de trabajo:** 18 PRs en tres etapas, uno por commit, desde `mejoras-critica`, mergeados con "Create a merge commit" antes de empezar el siguiente. La etapa A está detallada para programarla. De la B y la C están decididos el alcance y el orden; los detalles de cada PR que lleva boceto se escriben después de elegirlo.

| Etapa | PRs | Hallazgos |
|---|---|---|
| A. Los graves | A1 a A6 | F1 a F7, F17, F21, F31, F40, F42, F46, F49 |
| B. Antes de abrir las cuentas | B1 a B3 | F8, F9, F15, F16, F22, F24, F26, F27, F32, F33, F38, F39, F41, F44 |
| Lanzamiento | pasos en `supabase/README.md` | |
| C. Pantalla por pantalla | C1 a C9 | F10 a F14, F18 a F20, F23, F25, F28 a F30, F34 a F37, F43, F45, F47, F48, F50 |

## Reglas para todos los PRs
- Sin librerías nuevas. Nombres en español, camelCase. Commits y PRs sin atribución a Claude.
- No cambian las claves ni la forma de lo guardado en localStorage sin migrarlo. Los ids del plan son string.
- Lo que cambia cómo se ve lleva **boceto**: se muestran opciones y se programa la elegida.
- Los mocks nuevos se suben solo si el usuario lo confirma.
- Cada merge a `main` sale a producción, donde las cuentas siguen apagadas hasta el lanzamiento: todo tiene que andar con `VITE_CUENTAS` prendida y apagada.
- Antes de cada commit: `for s in compras ingreso macros pesos cuenta recetas; do node scripts/probar-$s.mjs; done` sin fallas, `npm run build` ok con las cuentas prendidas y apagadas, y revisión en el navegador a 1440, 390 y 320 px, con teclado.

## Casos que hay que cuidar
1. **Spoonacular sin cuota con un plan cargado en un dispositivo nuevo**: se ven todas las recetas como "no pudimos cargarla"; nada parece borrado (A1).
2. **Ingredientes ya tildados u ocultos con el nombre viejo**: siguen tildados después de unificar nombres, en el dispositivo y en la cuenta (A2).
3. **"Castañas de agua" no es agua**: las reglas de limpieza no se llevan ingredientes reales (A2).
4. **Botón Atrás con una ventana abierta, o que se cierra y cambia de sección a la vez**: un toque hace una sola cosa y no saca de la app (A4).
5. **Acción pendiente que se cruza con Google, con otra cuenta o con una ventana cerrada sin entrar**: se retoma una sola vez, o se descarta (A6).

---

# Etapa A: los graves

## A1. Las recetas del plan no desaparecen (F1)
**Boceto:** elegidos B (un solo aviso arriba del plan) y 1 (franja ámbar en la lista), con "Reintentar" en naranja sólido y letra más grande.
**Archivos:** `src/lib/cacheRecetas.js`, `src/hooks/useRecetasDetalle.js`, `src/App.jsx`, `Planificador.jsx`, `ListaCompras.jsx`, `style.css`; prueba nueva `scripts/probar-recetas.mjs`.

**Interfaces**
- `estadoReceta(id)` en `cacheRecetas.js` → `"lista" | "noExiste" | "fallo" | "cargando"`.
- `useRecetasDetalle(ids)` → `{ recetas, fallidas: Set<string>, cargando, reintentando, reintentar() }`. En `recetas`, una fallida va como `null`: así ya la cuentan como "sin datos" `macrosDelDia` y la tarjeta "Receta no disponible".

**Pasos**
- [x] Prueba, con `globalThis.fetch` simulado:
```js
caso("una receta que falla queda como fallo, no como cargando", async () => {
    await assert.rejects(obtenerRecetaCacheada("1"));      // fetch → 500
    assert.equal(estadoReceta("1"), "fallo");
});
caso("al reintentar y andar, queda lista", async () => {   // fetch → { id: 1 }
    await obtenerRecetaCacheada("1");
    assert.equal(estadoReceta("1"), "lista");
});
caso("sin id en la respuesta, no existe", async () => {    // fetch → {}
    await obtenerRecetaCacheada("2");
    assert.equal(estadoReceta("2"), "noExiste");
});
```
- [x] `Planificador`: mostrar **todos** los ids de la franja (sacar el filtro `recetas.has`). Cargando: tarjeta gris con "Cargando…". Fallida: "No pudimos cargarla", con Mover y Quitar; "Reintentar" va en el aviso y las pide todas juntas. No existe: "Receta no disponible" y Quitar.
- [x] El título de una fallida sale de los favoritos si está ahí. No se guarda nada nuevo en el plan.
- [x] `ListaCompras`: con recetas fallidas, un aviso "Faltan los ingredientes de 1 receta" con Reintentar, arriba de los ingredientes que sí hay. "Agregá recetas al plan" solo si el plan está vacío. Reintentar una no vacía la lista mientras carga.
- [x] En el navegador: `/api/detalle` con error para todas y para una sola; reintentar cuando vuelve; quitar una fallida.

## A2. Ingredientes con nombres de verdad (F2)
Se resuelve en el cliente, a partir del nombre en inglés que ya trae cada receta: no gasta cuota de Spoonacular ni de DeepL y corrige también las recetas ya guardadas.

**Archivos:** nuevo `src/lib/ingredientes.js`; `src/lib/listaCompras.js`, `src/lib/storage.js` (`leerClavesCompras`), `src/lib/datosCuenta.js`; pruebas en `scripts/probar-compras.mjs` y `probar-cuenta.mjs`.

**Interfaces**
- `claveIngrediente(nombreIngles: string, original?: string): string`: saca medidas y frases de preparación, y unifica sinónimos. Aplicarla dos veces da lo mismo.
- `nombreIngrediente(clave: string, nombreEs?: string): string`: diccionario propio; si no está, la traducción que vino.
- `seCompra(clave: string): boolean`: `false` solo para agua.

**Pasos**
- [x] Prueba, con nombres reales de `mocks/`:
```js
const CLAVES = {
    "oil": "oil", "vegetable oil": "oil",
    "extra virgin olive oil": "olive oil",
    "firmly brown sugar": "brown sugar",
    "flour to dust": "flour",
    "all purpose flour dissolve in 1 of water": "flour",
    "tsp paprika": "paprika", "tsp chili powder": "chili powder",
    "couple of pepper flakes": "pepper flakes",
    "sea salt": "salt", "catsup": "ketchup",
    "water chestnuts": "water chestnuts",
};
for (const [original, clave] of Object.entries(CLAVES)) {
    assert.equal(claveIngrediente(original), clave);
    assert.equal(claveIngrediente(clave), clave);
}
assert.equal(nombreIngrediente("oil", "petróleo"), "Aceite");
assert.equal(nombreIngrediente("calamansi", "calamansi"), "calamansi");
assert.equal(seCompra("water"), false);
assert.equal(seCompra("water chestnuts"), true);
```
- [x] Prueba: dos recetas con "olive oil" y "extra virgin olive oil" dan **una** fila con el total sumado; el agua no aparece.
- [x] Un nombre que solo es una forma ("strips", "pieces", "chunks") toma el resto de `originalName`: `claveIngrediente("strips", "Strips, Green Pepper")` da `"green pepper"`. Lo ya tildado como "strips" se pierde: no hay de dónde sacar a qué receta era.
- [x] Diccionario inicial: todos los ingredientes de `mocks/` más unos 150 comunes, en rioplatense (manteca, zapallito, verdeo, salsa de soja, ananá, morrón).
- [x] Migración de lo tildado y oculto: `leerClavesCompras` pasa cada clave por `claveIngrediente`, sin repetidos, igual que ya hace con el formato viejo. Lo que llega de la cuenta pasa por lo mismo. Prueba: con `["extra virgin olive oil"]` tildado, "olive oil" sigue tildado, y en la cuenta no queda la fila vieja.

## A3. Deshacer en el plan y en favoritos (F4, F46)
**Archivos:** `src/lib/storage.js`, `usePlanSemanal.js`, `App.jsx`, `Planificador.jsx`, `Favoritos.jsx`, `Aviso.jsx`; prueba nueva `scripts/probar-plan.mjs`.

**Interfaces**
- `insertarReceta(id, dia, franja, indice): boolean` en `storage.js`; `usePlanSemanal()` suma `restaurar(id, dia, franja, indice)`.

**Pasos**
- [x] Prueba, con un `localStorage` simulado: con `["1","2","3"]` en una franja, quitar "2" e insertarla en 1 deja `["1","2","3"]`; insertar una que ya está devuelve `false` y no cambia nada.
- [x] Quitar del plan avisa "Quitamos {título}" con "Deshacer", que la devuelve a su lugar.
- [x] Sacar una ★ en Favoritos avisa igual. Al deshacer, vuelve al final, como cuando se guarda: es el orden que usa la cuenta.
- [x] El foco pasa a la receta siguiente o, si no hay, a "+ Agregar" (en Favoritos, a la tarjeta siguiente o a "Explorar recetas"). Nunca queda en `BODY`.
- [x] `Aviso`: 4 s sin acción, 8 s con acción, y se pausa con el mouse o el foco encima.

## A4. Atrás, recargar y enlaces (F5, F17, F42)
**Archivos:** nuevos `src/lib/ruta.js` y `src/hooks/useNavegacion.js`; `App.jsx`, `privacidad.html`; prueba nueva `scripts/probar-ruta.mjs`.

**Interfaces**
- `hashDeSeccion("favoritos")` → `"#/favoritos"`; `seccionDesdeHash(hash)` → sección o `null`; `tituloDeSeccion("compras")` → `"Lista de compras · Mealify"`.
- `useNavegacion(abrirApp)` → `{ seccion, irA(seccion) }`, con `seccion` en `null` en la portada. Reemplaza a `seccionActiva` y `mostrarApp`. Las ventanas no pasan por `App`: cada `Modal` y el menú del celular se anotan en `src/lib/ventanas.js` al abrirse.

**Pasos**
- [x] Prueba: ida y vuelta de las cinco secciones; `""`, `"#/"` y `"#/cualquiera"` dan `null`.
- [x] Cada cambio de sección suma una entrada al historial, cambia `document.title` y sube al principio de la página. Tocar la sección actual no suma nada.
- [x] Una sola entrada para "hay una ventana abierta": se suma cuando `hayVentana` pasa a `true`, así pasar del detalle a "Agregar al plan" no suma otra. Atrás cierra la ventana como su ×. Cerrarla con × saca la entrada. Si la ventana se cierra y a la vez cambia la sección ("Buscar recetas" desde el plan), la entrada de la ventana se reemplaza por la de la sección.
- [x] La app abre sin portada si la dirección trae una sección o si hay una sesión guardada (`CLAVE_SESION`). "Empezar ahora" suma `#/buscar`, y Atrás desde ahí vuelve a la portada.
- [x] La vuelta de Google sigue andando: limpia `?ingreso=` y deja `#/buscar`.
- [x] `privacidad.html`: "Ir a la app" va a `/#/buscar`.
- [x] En el navegador: recargar en cada sección; Atrás con cada ventana; dos ventanas seguidas; Adelante después de Atrás; un enlace directo a `#/compras` sin cuenta muestra la invitación.

## A5. Ventana de receta y ★ (F6, F7, F31, F49)
**Elegido (2026-12-28):** en el celular, la receta es una hoja que sube desde abajo (B), con ★ y "Agregar al plan" fijos al pie; ★ vacía y llena (1). En escritorio sigue siendo una ventana, con la × fija.
**Archivos:** `Modal.jsx`, `ModalReceta.jsx`, `RecetaCard.jsx`, `style.css`.

- [x] La × queda siempre a la vista al bajar, en todas las ventanas (`position: sticky`). Se mide con la receta más larga: después de bajar todo, la × está dentro de la pantalla.
- [x] Con una ventana abierta, el fondo no se desplaza, y al cerrarla la página está donde estaba.
- [x] ★ con `aria-pressed` y `aria-label="Guardar {título} en favoritos"`; el nombre no cambia al marcarla, cambia el estado.
- [x] El título de cada tarjeta y el del detalle son encabezados; "Ver receta" y "Agregar al plan" llevan `aria-describedby` al título.

## A6. Crear la cuenta sin perder lo que hacías (F3, F21, F40)
**Archivos:** nuevo `src/lib/pendiente.js`; `App.jsx`, `ModalIngreso.jsx`, `Bienvenida.jsx`, `RecetaCard.jsx`; prueba nueva `scripts/probar-pendiente.mjs`.

**Interfaces**
- `guardarPendiente({ tipo: "plan" | "favorito", receta })`, `tomarPendiente()` (la devuelve y la borra) y `descartarPendiente()`. Va en `sessionStorage`, así sobrevive a la ida a Google. De la receta guarda solo `id`, `title`, `image`, `imageType` y `dishTypes`.
- `onAgregarPlan` pasa a recibir la receta en lugar del id.

**Pasos**
- [x] Prueba: tomarla dos veces da la receta y después `null`; un valor roto en `sessionStorage` da `null`.
- [x] La ventana dice para qué es: "Creá tu cuenta para agregar *Pollo Turbo* a tu plan" o "…para guardar *Pollo Turbo* en favoritos". Abre en "crear", con "¿Ya tenés cuenta? Entrá" a la vista. Desde el botón "Entrar" sigue como hoy.
- [x] Se retoma cuando los datos de la cuenta ya cargaron y no queda ninguna ventana de datos abierta: el favorito se guarda (si no estaba) y avisa; el plan abre "Agregar al plan" con esa receta.
- [x] La bienvenida aparece después, nunca antes. Cerrar el ingreso sin entrar descarta lo pendiente.
- [x] El aviso "tu cuenta está creada" no queda tapado: si sigue la bienvenida, lo dice su título.
- [x] "Empezar a planificar" lleva al Planificador.
- [x] En el navegador, con el servidor simulado: cuenta nueva, cuenta con datos, ingreso cancelado y vuelta de Google.

---

# Etapa B: antes de abrir las cuentas

## B1. Ventanas de la cuenta (F22, F26, F27, F32, F38, F39, F41, F44)
**Hecho el 2026-12-28.**

- **F22:** los favoritos del dispositivo y de la cuenta se **suman** en lugar de borrarse. Cambia lo decidido el 2026-12-26 ("gana la cuenta"); el plan sigue eligiéndose. Si solo difieren los favoritos, no se pregunta nada. El botón dice la consecuencia: "Usar el plan de mi cuenta" o "Usar el de este dispositivo". Pruebas en `probar-cuenta.mjs`.
- **F26:** al enviar con errores, el foco va al primer campo con error, en ingreso, contraseña, perfil y peso.
- **F27:** cambiar la contraseña pide la actual y la comprueba antes de guardar. En recuperar no se pide.
- **F32:** "3 registros de peso" en lugar de "3 pesos". Junto con esto, el texto de la invitación cuando la cuenta ya tiene datos.
- **F38:** el código incorrecto marca los casilleros en rojo.
- **F39:** "Volver" desde el código de una cuenta nueva lleva a "crear" con el mail cargado.
- **F41:** la barra de seguridad dice todo lo que falta: "Falta: número, símbolo y 2 caracteres". Prueba en `probar-ingreso.mjs`.
- **F44:** el menú lateral se puede desplazar y usa `100dvh`: "Cerrar sesión" y "Borrar mi cuenta" se alcanzan a 667x375.

## B2. Datos del perfil (F9, F24, F33)
**Hecho el 2026-12-28.** Elegidos: actividad A (renglones con círculo) y aviso 2 (recuadro al final).

**Boceto:** actividades con su descripción a la vista, y dónde y cómo se ve el aviso de consultar con un profesional.
- **F9:** cargar un peso no pisa lo que se está editando en "Tus datos": solo se actualizan los campos sin tocar. Al guardar no se pierde el foco. Prueba en `probar-macros.mjs`: con la edad editada a 45 sin guardar y un peso nuevo, la edad sigue en 45 y el peso se actualiza.
- **F24:** una línea dice para qué se usan los datos y qué son los macros. A menores de 18 no se les ofrece "Bajar", y un perfil ya guardado así se calcula como "Mantener". Pruebas para 17 y 18 años.
- **Consultar con un profesional** (pedido por el usuario el 2026-12-27): "Es una estimación para orientarte. Para seguir un plan de alimentación, consultá siempre con un profesional de la nutrición." Va en los dos lugares donde se muestra el objetivo: el final de la bienvenida, que hoy solo dice que es una estimación, y Mi progreso, donde reemplaza a "no un consejo médico". Siempre a la vista, no escondido en una ayuda. A menores de 18, donde iría "Bajar": "Si querés bajar de peso, consultalo antes con un profesional de la nutrición."
- **F33:** "1,65" en altura se entiende como 165 cm. Prueba con "1,65", "1.65" y "165".

## B3. Buscar (F8, F15, F16)
**Hecho el 2026-12-28.** Elegido: B (filtros en una fila que se desliza). El texto de la falla del servidor cambió a pedido del usuario.

**Boceto:** buscador con × para limpiar y filtros siempre visibles.
- **F8:** campo con etiqueta, dentro de un `<form role="search">`; un `role="status"` anuncia "Buscando", la cantidad de resultados, vacío y error.
- **F15:** sin conexión: "Revisá tu conexión". Con error del servidor: "Algo falló de nuestro lado. Probá en un rato."
- **F16:** Enter con el campo vacío o con espacios no busca; × limpia y vuelve a las sugerencias.

## Lanzamiento
Repasar juntos el texto de privacidad y seguir "Lanzamiento" en `supabase/README.md`. Las cuentas se abren acá: la etapa C no hace falta para eso.

---

# Etapa C: pantalla por pantalla

Hecha el 2026-12-28 (C3 aparte; C1, C2 y C4 a C9 en un solo commit, porque comparten archivos). Los bocetos y lo elegido están en `docs/bocetos/`.

| PR | Qué incluye | Hallazgos | Boceto |
|---|---|---|---|
| C1. Agregar al plan | La ventana nombra la receta y muestra qué hay en cada comida; al buscar desde una comida queda a la vista "Eligiendo para Lunes · Desayuno"; botón igual a los demás | F12, F13, F25 | sí |
| C2. Resultados | Tiempo y kcal en lugar de "Sin categoría", y "Ver más" | F14 | sí |
| C3. Texto de la receta (hecho el 2026-12-28) | Cantidades en gramos y ml, y vocabulario rioplatense con el diccionario de A2 | F10 | no |
| C4. Planificador | Marcar hoy, empezar semana nueva (con deshacer), repetir una receta en otro día, comidas alineadas entre días | F11, F36 | sí |
| C5. Lista de compras | Filas compactas, pasillos que se pliegan, tildados al final, avance que no se pierde; "Limpiar marcados" solo si hay | F19, F34 | sí |
| C6. Mi progreso | Peso y objetivo arriba, "Tus datos" plegado | F20 | sí |
| C7. Navegación | Barra inferior en el celular; pestañas en una línea en escritorio | F18, F29 | sí |
| C8. Portada | "Ya tengo cuenta", qué se puede hacer sin cuenta, objetivo y peso (con el aviso de consultar con un profesional); logo legible; descripción e imagen al compartir | F23, F30, F43, F50 | sí |
| C9. Terminaciones | Título y grilla de Favoritos alineados, bordes de campos, foco visible, áreas táctiles de 44 px, `:hover` solo con mouse | F28, F35, F37, F45, F47, F48 | sí |

**Para tener en cuenta**
- **C2:** pedir tiempo y kcal en la búsqueda gasta más cuota por pedido. Antes de programarlo se confirma el costo en la documentación de Spoonacular y se decide con ese número. Cambia lo que devuelve `/api/buscar`: hace falta otra versión en la dirección, por la CDN, y mocks nuevos.
- **C6 y C9:** tocan diseños que ya elegiste (Mi progreso en dos columnas, Favoritos centrados). Los bocetos incluyen "dejarlo como está".
- **F28 (reducir movimiento):** elegiste animar siempre el 2026-10-26. Queda así, salvo que en C9 decidas lo contrario.

## Orden
A1 → A2 → A3 → A4 → A5 → A6 → B1 → B2 → B3 → lanzamiento → C1 a C9. A6 necesita A4 (una ventana, una entrada en el historial). C3 necesita A2. En la etapa C el orden se puede cambiar.

Al terminar cada etapa, repetir la crítica para ver cuánto mejoró la nota.
