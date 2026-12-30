# Los 90 hallazgos de la tercera crítica: plan

> Armado el 2026-12-30. Los hallazgos (F1 a F90) son los de la tercera crítica, 29/40: `docs/criticas/2026-12-30.md`. Ahí están el lugar exacto y la evidencia de cada uno.

**Objetivo:** resolver los 90. Las cuentas se pueden abrir al terminar la parte 2; el resto no las frena.

**Forma de trabajo:** siete partes con un PR cada una, desde `mejoras-critica`. El usuario prueba cada una en el link de prueba antes del PR, y mergea con "Create a merge commit".

| Parte | Hallazgos | Bocetos | SQL |
|---|---|---|---|
| 1. Lo grave y la cuota | F1, F2, F3, F12, F14, F22, F37, F41, F62, F63, F65, F66, F77, F89 (14) | uno | no |
| 2. La cuenta y la primera visita | F7, F38, F39, F40, F50, F60, F61, F87, F90 (9) | uno | no |
| **Acá se pueden abrir las cuentas** | | | |
| 3. Textos y detalles | F13, F15, F16, F19, F24, F26, F33, F34, F35, F36, F42, F43, F44, F45, F46, F47, F48, F49, F56, F57, F76, F78, F79 (23) | no | no |
| 4. Compras | F5, F6, F10, F28, F29, F69 (6) | uno | 006 |
| 5. El plan | F4, F8, F9, F17, F18, F23, F25, F30, F51, F52, F53, F58, F70, F80, F81 (15) | tres | no |
| 6. Aspecto general | F11, F20, F21, F27, F31, F32, F54, F55, F59 (9) | tres | no |
| 7. Letra grande, accesibilidad y velocidad | F64, F67, F68, F71, F72, F73, F74, F75, F82, F83, F84, F85, F86, F88 (14) | no | no |

## Reglas para todas las partes
- Antes de arreglar un hallazgo se reproduce. Si no pasa, se anota y no se toca nada.
- Sin librerías nuevas sin preguntar. Nombres en español, camelCase. Commits y PRs sin atribución a Claude.
- No cambian las claves ni la forma de lo guardado sin migrarlo.
- Lo que cambia cómo se ve lleva boceto (desde el 31, en `docs/bocetos/`), con la opción de dejarlo como está. Se programa la elegida.
- Todo anda con `VITE_CUENTAS` prendida y apagada.
- Si cambia lo que devuelve `/api`, cambia la versión de la dirección (por la CDN) y se confirma cuántos puntos de Spoonacular cuesta antes de programarlo.
- Un SQL nuevo lo corre el usuario antes del merge. La versión publicada tiene que seguir andando con el SQL ya corrido.
- Antes de cada commit: todas las pruebas sin red, los dos builds y recorrido a 320, 390, 1024 y 1366 px, con teclado.

## Decisiones ya tomadas que la crítica cuestiona
Se preguntan de nuevo en su parte, con "dejarlo como está" entre las opciones. Si el usuario lo deja, el hallazgo se cierra así.

| Hallazgo | Lo que se eligió | Lo que propone la crítica | Recomendación |
|---|---|---|---|
| F7 (parte 2) | Sin cuenta solo se busca y se ven recetas (2026-12-26) | Armar el plan sin cuenta, y pedirla para no perderlo | Cambiarlo: quien llega desde el portfolio prueba la app sin registrarse. El ejemplo de Plan y Compras queda para cuando están vacíos |
| F60 (parte 2) | Cuatro tipos de carácter y repetir la contraseña (2026-12-27) | Pedir solo largo, sin repetirla | Dejarlo: funciona y ya está explicado con la barra |
| F4 (parte 5) | Los íconos del plan aparecen al pasar el mouse (2026-12-29) | Que se vea siempre algo | Un "⋯" gris a la vista, y los íconos como hoy |

## Casos que hay que cuidar
1. **Un dato dañado con la cuenta abierta** (F62): el valor vacío de reemplazo nunca se manda a la cuenta, porque borraría lo que está bien guardado ahí. Se vuelve a bajar de la cuenta (parte 1).
2. **Navegador con el almacenamiento bloqueado** (F63): la app anda en memoria y avisa una sola vez que no se va a guardar (parte 1).
3. **Alguien arma un plan sin cuenta y después entra a una que ya tiene plan** (F7): se le pregunta cuál quiere, como en la migración de hoy (parte 2).
4. **Una pestaña sin actualizar cuando llega un 1½ de otro dispositivo** (F28): la versión de hoy lo leería como 1. Por eso la app aprende a leer los medios en la parte 1, y recién se pueden elegir en la parte 4.
5. **La lista se comparte con una receta que no cargó** (F5): el texto dice que faltan sus ingredientes (parte 4).

---

# Parte 1. Lo grave y la cuota

- [x] **F1, F2** La franja de Favoritos ("Acá no filtramos por tus alergias (gluten). Revisá los ingredientes…") también en `Planificador`, `ListaCompras` y "De tus favoritos" (`ModalElegirReceta`), si hay alergias y hay recetas. Sale de `FranjaAlergias`, que ya existe. También en la lista de comidas simples (`ModalSimple`), que ofrece tostadas y alfajor.
- [x] **F62** `storage.js` y `cacheRecetas.js`: una sola función para leer, que atrapa el error y revisa la forma. Lo dañado se guarda aparte (`danado:<clave>`) y se usa el valor vacío. Con cuenta, ver el caso 1. En `main.jsx`, un límite de error con "Algo se rompió" y "Recargar". Pruebas en `probar-guardado.mjs` (nuevo): JSON roto y forma inesperada en cada clave, y que nada vacío se mande a la cuenta.
- [x] **F63, F77** Mismo lugar: si no se puede leer o escribir, se sigue en memoria. Aviso: "No pudimos guardar en este dispositivo". Pruebas con el almacenamiento bloqueado y lleno.
- [x] **Preparar F28** `storage.js`: leer porciones de medio en medio (½ a 12), todavía sin poder elegirlas. Prueba en `probar-plan.mjs`.
- [x] **F65** `api.js`: 15 segundos como máximo por pedido. Después, el error con "Reintentar" que ya existe, distinto del de sin conexión.
- [x] **F89, F22, F14** `useBusqueda.js`: hoy cada visita nueva pide recetas al azar, que no se guardan y gastan cuota. Pasan a ser las primeras de una búsqueda sin texto que cambia cada día, como ya se hace con alergias: la CDN la guarda y la comparten todos. Se pide al abrir Buscar. Esas recetas traen calorías, así que todas las tarjetas muestran lo mismo y desaparece la lista de categorías en minúscula. `/api/random` se borra si nada más lo usa.
- [x] **F12** `listaCompras.js`: orden fijo de pasillos, con el recorrido de un súper: verdulería, carnicería, lácteos, panadería, almacén, bebidas, congelados. "Otros", al final. Un pasillo sin lugar en el orden va antes de "Otros". Pruebas en `probar-compras.mjs`.
- [x] **F3** `Aviso.jsx`: no se va mientras se navega con teclado, y Ctrl+Z (Cmd+Z en Mac) hace lo del botón "Deshacer". En un campo de texto, Ctrl+Z sigue siendo el del campo.
- [x] **F66** `scroll-padding` arriba y abajo, así el encabezado y la barra fija no tapan el control con foco.
- [x] **F41** (boceto 31, elegido A) El aviso al tildar en el celular, sin tapar la lista. Se conserva "Deshacer".
- [x] **F37** (boceto 31b, elegido 1) Contacto, Privacidad, Términos y Spoonacular también desde adentro de la app.

# Parte 2. La cuenta y la primera visita

- [x] **F7** (boceto 32, elegido C: dejarlo como está. No se programa nada) Usar el plan sin cuenta. Si se elige: ★, plan, compras y progreso andan en el dispositivo; la cuenta se ofrece cuando ya hay algo armado; `privacidad.html` y sus fechas se actualizan; se revisan `Ejemplo`, `InvitacionCuenta`, `pendiente.js` y la migración. Es el cambio más grande de esta parte.
- [x] **F50** (con F7) Los mismos botones para crear la cuenta en las cuatro secciones.
- [x] **F60** (queda como estaba; se le avisó al usuario que puede cambiarlo) Reglas de la contraseña. Si cambian, también en el panel de Supabase, que lo hace el usuario.
- [x] **F40** Quien ya tiene plan, favoritos o perfil en el dispositivo entra directo, sin pasar por la portada: al Plan si esta semana tiene comidas y, si no, a Buscar. El logo sigue como hoy, y a la portada se llega desde el enlace que sume F37.
- [x] **F39** "Empezar ahora" abre Buscar con "Eligiendo para hoy, almuerzo" (la próxima comida, según la hora).
- [x] **F61** Registrar el peso sin completar antes edad, altura y meta. El objetivo sigue pidiendo todo.
- [x] **F38** (boceto 32b, elegido 1) "¿Cómo funciona?" corto: paquetes, porciones, "Seguro ya tenés" y el objetivo.
- [x] **F87, F90** Portada: sin desborde de 12 px durante la entrada, y sin una palabra sola en el último renglón.

**Después de esta parte:** abrir las cuentas, siguiendo "Después de las cinco partes, B" de `2026-12-28-hallazgos-restantes.md` y "Lanzamiento" de `supabase/README.md`.

# Parte 3. Textos y detalles

Son muchos y chicos. Van en tres commits.

**Lo que hace la app**
- [x] **F24** Mover abre sin destino elegido ("Elegí a dónde moverla").
- [x] **F26** "Agregar al plan" propone la próxima comida libre (`siguienteLibre`) y no una ocupada. Pruebas en `probar-semana.mjs`.
- [x] **F42** El aviso "Ver plan" se cierra al llegar al plan.
- [x] **F43** Sin cuentas, una pestaña se entera de lo que cambió en la otra.
- [x] **F36, F78** "Completá este dato" solo si está vacío; si no es un número, "Escribí solo el número, por ejemplo 30". Se aceptan "67kg" y "165cm". La edad con decimales se rechaza. Pruebas en `probar-macros.mjs`.
- [x] **F79** El peso acepta fechas desde el año 2000. Lo ya guardado no se toca.
- [x] **F76, F56, F57** La búsqueda acepta hasta 80 caracteres, también por la dirección. Las palabras larguísimas no desbordan.
- [x] **F33** Un solo botón para cargar el peso.

**Lo que dice**
- [x] **F13** "Contamos tus porciones y una más por cada persona". Se confirma que vale para las recetas de porción chica. No vale para esas (los demás comen lo mismo que vos): lo aclara "¿Cómo funciona?".
- [x] **F16** "606 de 1.520 kcal por día" y, si corresponde, que hay días a medio armar.
- [x] **F19** Un nombre por sección: "Plan" y "Compras", en el menú, los títulos y los avisos.
- [x] **F48** En la receta, "Rinde 4" arriba y "Para 2" en los ingredientes.
- [x] **F49** "Vaciar" en rojo, como borrar la cuenta. Es el estilo que ya existe.
- [x] **F34, F35** Ícono sin señal, y dos o tres búsquedas sugeridas cuando no hay resultados. Sumar el ícono necesita permiso para bajarlo. Se dibujó tachando el que ya estaba, sin bajar nada.

**Los ingredientes** (pruebas en `probar-compras.mjs` y `probar-simples.mjs`)
- [x] **F15** "Pasas y frutas desecadas" y "Nueces y semillas". Los pasillos plegados guardados con el nombre viejo se pasan al nuevo.
- [x] **F44** Buscar "medialuna" muestra el croissant, sin cambiarle el nombre. Mate, solo si se confirma en una fuente. No apareció una fuente para el mate cebado: no se sumó, y se puede escribir a mano.
- [x] **F45** Los aros de cebolla: se mira qué piden las recetas antes de juntarlos con "Cebolla". Piden cebolla cruda en aros: se juntaron.
- [x] **F46** Sin cantidad, dice "A gusto".
- [x] **F47** Cuando se usa muy poco de un paquete, "Se usa muy poco: podés reemplazarlo". Hasta el 2 % del paquete; no se dice en las especias ni en los básicos (harina, azúcar, aceite, caldo).

# Parte 4. Compras

- [x] **SQL 006**, uno solo para F6 y F28: tabla de lo agregado a mano, con permisos por usuario y borrado junto con la cuenta; y porciones de medio en medio. Pruebas en `probar-rls.mjs` y `probar-nube.mjs`.
- [x] **F6** (boceto 33d D) "Agregar algo más" (papel, detergente), en su propio grupo. Clave nueva en localStorage. Se suma a la migración, a la sincronización y a `privacidad.html`.
- [x] **F5** (boceto 33d D) "Compartir lista": la ventana de compartir del teléfono y, si no hay, copiar. Solo lo que falta, por pasillo. No manda nada a ningún servidor. Pruebas del texto en `probar-compras.mjs`.
- [x] **F29, F10** (bocetos 33d D y 33c 1) En el celular, el primer ingrediente más arriba (hoy a 509 px de 844), y un cierre cuando está todo comprado.
- [x] **F28** Porciones de 1½ y 2½. Va acá porque comparte el SQL.
- [x] **F69** Lugar reservado mientras carga la lista: el salto baja de 0,186 a menos de 0,1.

# Parte 5. El plan

- [x] **F4, F25, F58** (bocetos 34 A y 34b 1) En la compu: que se note que cada receta se puede mover, repetir y quitar; "+" separado de la tarjeta, y botones de 32 px o más.
- [x] **F51, F30, F52, F9** (bocetos 35 A, 35b 1 y 35c) En el celular: ver la semana entera, comidas vacías más bajas, "Vaciar" con texto y un camino a la lista.
- [x] **F8, F23** (bocetos 36 A y 36b 1) Decir qué recetas ya están en el plan, en las tarjetas y en la receta abierta.
- [x] **F53, F81** Comidas simples: decir que hay más, y "Escribir otra" y "Elegir una receta" antes de la lista.
- [x] **F17, F18** Mover y repetir en otra semana, sin perder las porciones. "Deshacer" vuelve a la semana de origen. Pruebas en `probar-plan.mjs`.
- [x] **F80** En el calendario se anda con las flechas, y Tab lo pasa de largo.
- [x] **F70** Lugar reservado mientras cargan las tarjetas del plan. El salto bajó de 0,072 a 0,015 en el celular. En la compu, de 0,093 a 0,082 si el dispositivo no conoce ninguna receta (los nombres largos ocupan más renglones y no se puede saber antes), y a 0,001 si ya las conoce.

# Parte 6. Aspecto general

Es la que más cambia cómo se ve Mealify. Va antes de la parte 7 para no ajustar dos veces lo mismo.

- [x] **F32** (boceto 37 B) Las cantidades en negro y los íconos de adorno en gris. El usuario eligió que los títulos y las barras sigan en naranja.
- [x] **F31, F11** (bocetos 38 A, 38b 1, 38c y 41 A) En la compu, tarjetas con la foto a lo ancho y la ★ encima, y su forma vacía mientras cargan. Las fotos se piden en la medida nueva.
- [x] **F54, F20, F21** (bocetos 39 A, 39b 1 y 39c) En el celular: logo y nombre juntos, todas las ventanas desde abajo y un solo margen de 16 px.
- [x] **F27** (boceto 40, opción 1) Las últimas búsquedas al tocar el campo. Quedan solo en el dispositivo y se pueden borrar. Se suma a `privacidad.html`.
- [x] **F55, F59** El recuadro de foco no pisa el texto. Letra de 13 px o más.

# Parte 7. Letra grande, accesibilidad y velocidad

- [x] **F67, F68, F71, F72, F73, F74, F75** Con la letra del teléfono o del navegador al 200 %, nada se corta, se pisa ni se sale. Medido a 390 y 1366 px, y con el espaciado de WCAG 1.4.12.
- [x] **F82, F83** El nombre para lectores de pantalla y control por voz empieza con lo que se ve.
- [x] **F84, F85** Áreas de 44 px, también a 320 px. Donde no entra (siete días en 320 px), 40 px como mínimo, y se anota. Quedó así: la tira de días mide 40 × 58 px a 320 px; lo demás del celular, 44 o más.
- [x] **F86** Lo elegido se distingue con colores forzados.
- [x] **F88** Las ventanas, las secciones y Supabase se bajan cuando hacen falta. Se mide antes y después. Si una parte no llega a bajar, "Reintentar". Medido (comprimido): el código que se baja al entrar pasó de 200 a 117 KB con cuentas, y de 138 a 111 KB sin cuentas.
- [x] **F64** La app abre sin conexión. Se guarda la app, no las recetas: los términos de Spoonacular solo dejan guardarlas una hora. Que la lista completa ande sin señal se decide con la cuota (paso siguiente). Una versión nueva se tiene que ver al recargar, sin quedar trabada en la vieja.

---

# Después
1. Repetir la crítica.
2. La cuota de Spoonacular y la visibilidad, como está en `2026-12-28-hallazgos-restantes.md` (C y D). F89 ya baja el gasto. Quedan para ahí el límite por persona y qué se puede guardar.
