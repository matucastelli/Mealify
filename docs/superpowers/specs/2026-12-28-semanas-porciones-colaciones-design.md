# Segunda tanda: semanas, porciones y colaciones

> Diseño armado con el usuario el 2026-12-28. Estado: **aprobado**.

## Objetivo
Que Mealify sirva para usarla todas las semanas, antes de prender las cuentas en producción:
- planificar la semana que viene y volver a las anteriores,
- cargar lo que se come de verdad: merienda, colaciones y más de una porción,
- cocinar con las cantidades propias, no con las de la receta.

Resuelve los hallazgos F1, F3, F6 y F8 de la segunda crítica y suma las colaciones, que pidió el usuario.

## Qué se eligió
| Tema | Decisión | Boceto |
|---|---|---|
| Semanas | Flechas y, al tocar la fecha, un calendario del mes. Se guardan todas | 15 C (prototipo) |
| Merienda y colaciones | Merienda fija; las colaciones se suman si se quiere | 16 A |
| Cargar algo simple | Lista de cosas comunes con sus calorías; si no está, se escribe | 17 A |
| Porciones | Etiqueta "1 porción" que despliega − y + ahí mismo | 18 C (prototipo) |
| Receta | − y + al lado de "Ingredientes" | 19 A |

Los bocetos están en `docs/bocetos/`; el prototipo, en `docs/bocetos/prototipo-semanas-porciones.html`.

## Fuera de alcance
- Recetas propias (etapa 4), agregar cosas a mano a la lista de compras y mandarla por WhatsApp.
- Porciones distintas para cada persona de la casa.
- Mover o repetir una receta de una semana a otra: para eso está copiar la semana.
- Cambiar los pasos de la receta: siguen con el texto original.
- Estadísticas de semanas anteriores en "Mi progreso".

## Cómo se usa

### Semanas
- Arriba del plan: flecha, fecha y flecha. La fecha dice "Esta semana", "Semana pasada", "Semana que viene", "Semana anterior" o "Más adelante", y abajo "28 dic al 3 ene".
- Tocar la fecha abre el calendario del mes. Los días con recetas tienen un punto, hoy está marcado y la semana que se ve está resaltada. Tocar un día va a esa semana y a ese día. Tiene "Ir a hoy" y el botón Atrás del celular lo cierra.
- La tira de días del celular muestra el mismo punto en los días con recetas.
- En otra semana aparece "Volver a esta semana".
- **Semana vacía:** "Copiar la anterior (9 recetas)" toma la última semana con recetas, aunque no sea la inmediata. "Elegir otra semana para copiar" abre el calendario para elegirla. Copia recetas, colaciones y porciones, no lo tildado en compras: la lista de esa semana empieza toda pendiente. Después se puede deshacer.
- Se pueden ver y cambiar semanas pasadas, y planificar hasta un año para adelante.
- **"Vaciar el plan"** pasa a ser "Vaciar esta semana" y solo toca la semana que se ve.
- **El lunes**, "Semana que viene" pasa a ser "Esta semana" sin que haya que hacer nada. Si la app quedó abierta desde la semana anterior, al volver a ella se muestra la nueva.
- La semana elegida vale para el plan y para la lista de compras. Al abrir la app siempre es la actual.
- **Lista de compras:** arriba lleva la misma fecha con flechas y calendario. Lo tildado y lo limpiado es de cada semana.
- **"Agregar al plan" desde Buscar o Favoritos:** la ventana suma la fecha con flechas arriba de los días, sin calendario. Empieza en la semana que se estaba viendo en el plan.
- Los avisos dicen la fecha cuando no es la semana actual: "Agregada al plan: Lunes 4 de enero · Almuerzo".

### Merienda y colaciones
- El orden del día es desayuno, almuerzo, merienda, cena y colaciones.
- Colaciones no tiene un hueco vacío: solo el enlace "+ Agregar colación". Lo cargado se ve igual que una receta, con un ícono en lugar de la foto.
- **"+ Agregar" en desayuno, merienda y colaciones** abre la lista de cosas simples, con buscador, "Escribir otra" y "Elegir una receta". En almuerzo y cena se sigue eligiendo una receta como hoy, con un enlace "Cargar algo simple".
- **La lista** tiene unas 40 cosas comunes en Argentina (frutas, yogur, tostadas, mate con facturas, frutos secos, alfajor), con calorías y macros por porción. Los valores salen de tablas públicas de composición de alimentos, y cada uno lleva su fuente en el archivo. Nada se pide a Spoonacular.
- **"Escribir otra"** pide el nombre (hasta 60 letras) y las calorías, que son opcionales (0 a 3.000). No queda guardada en la lista para la próxima.
- Si ya está cargado en esa comida, avisa que se pueden cambiar las porciones, como hoy con una receta repetida.
- Lo simple suma a las calorías del día. No va a la lista de compras, no se abre como receta y no se guarda en favoritos.
- Si algo escrito a mano no tiene calorías, el día avisa que falta ese dato, igual que hoy con las recetas sin datos. Si tiene calorías pero no macros, las calorías suman y el aviso aclara que las proteínas, grasas y carbohidratos no lo incluyen.
- **"Te quedan 400 kcal para…"** cuenta la merienda como una comida más. Las colaciones no: un día sin colaciones puede estar completo.
- Al agregar una receta se sugiere merienda si Spoonacular la marca como snack o postre. Colaciones no se sugiere nunca.
- La portada no cambia.

### Porciones
- Cada receta y cada colación del plan tiene su etiqueta: "Comés 1 porción", "Comés ½ porción", "Comés 6 porciones". Al tocarla aparecen − y + ahí mismo; al tocar otra cosa se cierra.
- Los valores son ½ y de 1 a 12. Empieza en 1.
- Son **solo de quien usa la app**: lo que come ese día. Las calorías de la tarjeta, del día y del promedio se multiplican por las porciones.
- **Compras:** cada comida suma lo propio más 1 porción por cada una de las demás personas, dividido por lo que rinde la receta. Si se comen 3 porciones o más y cada una tiene menos de 200 kcal (6 empanadillas), a los demás les toca lo mismo, y el plan lo avisa ahí mismo.
- **A repensar:** así quedó después de ver cinco variantes (boceto 20), pero el usuario no está convencido del todo. Está anotado en `docs/PROGRESO.md`.
- Si algo tildado o limpiado deja de alcanzar porque subieron las porciones o las personas, o porque se agregó otra receta, vuelve a pendientes, con el aviso y el "Deshacer" que ya existen. Si vuelve a alcanzar, se tilda solo. Para eso se recuerda **cuánto se compró** de cada cosa, no para cuántas personas. Como hoy, se recuerda mientras la app está abierta.
- "¿Para cuántos comprás?" (antes "Cocino para N personas") vale para todas las semanas. Si cambia, cada semana se revisa cuando se la mira.
- Mover y repetir una receta conservan sus porciones.

### Receta con tus cantidades
- Al lado de "Ingredientes" van −, "2 porciones" y +, de 1 a 144 (12 porciones para 12 personas). Si da media porción, muestra "½ porción".
- Si la receta se abre desde el plan, empieza en las que hay que cocinar para esa comida, las mismas que cuenta la lista. Desde cualquier otro lado, empieza en lo que rinde.
- Cambiarlas ahí no toca el plan ni la lista: es para mirar mientras se cocina.
- Reemplaza el recuadro provisorio de la primera tanda. Si la cantidad no es la original, arriba de los pasos dice: "Los pasos mencionan las cantidades originales, para 4 porciones."
- Los ingredientes son texto, no datos. Se cambia el número del principio, también en "De 2 a 3 cucharadas" y "aproximadamente 2 tazas":
  - tazas y cucharadas van a la fracción más cercana (¼, ⅓, ½, ⅔, ¾); gramos y mililitros, a un número redondo;
  - se ajusta el singular y el plural de las medidas y de los ingredientes que se cuentan ("2 huevos" → "1 huevo");
  - lo que no tiene número ("sal a gusto", "un par de pizcas") queda igual;
  - lo que está entre paréntesis queda igual si es el tamaño de un envase ("1 lata (400 g)") o si no es una medida ("para 2 tandas"), y cambia si es la misma cantidad en otra medida ("2 tazas (300 g)").
- Si la receta no dice cuánto rinde, no hay − y +.

### En la computadora
El plan sigue siendo la grilla de siete días. Suma una fila de merienda y, abajo, una de colaciones con su enlace. La fecha con flechas va entre el título y la grilla, y el calendario se abre como ventana. Las tarjetas usan la misma etiqueta de porciones.

## Datos

### Enfoques
| Enfoque | A favor | En contra |
|---|---|---|
| **A. Sumar la semana a cada fila del plan** (elegido) | Es la tabla que ya existe; dos dispositivos pueden cambiar comidas distintas sin pisarse | Hay más filas para traer |
| B. Un documento por semana | Una fila por semana | Si dos dispositivos tocan la misma semana, gana el último y se pierde lo otro |
| C. La semana actual como hoy y un archivo aparte para las viejas | Casi no cambia lo que hay | Hay que pasar datos de un lado al otro cada lunes, y no permite planificar para adelante |

### En el dispositivo
- `planes` reemplaza a `plan`: `{ "2026-12-28": { lunes: { desayuno: [], almuerzo: [{ id: "632810", porciones: 1 }], merienda: [], cena: [], colaciones: [] }, … } }`. La clave es el lunes de la semana, armada con la fecha local (nunca con `toISOString`). Las semanas vacías no se guardan.
- Los ids siguen siendo texto. Lo simple es `{ id: "simple:banana", porciones: 1, simple: { nombre, calorias, proteinas, grasas, carbohidratos } }`. Lo escrito a mano usa `simple:<uuid>`. El nombre y las calorías se guardan con el plan: si la lista cambia, lo viejo no.
- `comprasPorSemana` reemplaza a `comprasMarcadas` y `comprasOcultas`: `{ "2026-12-28": { marcadas: [], ocultas: [] } }`.
- **Paso de lo viejo a lo nuevo:** la primera vez que se abre la versión nueva, el plan guardado y sus compras pasan a la semana actual, con 1 porción. Primero se escribe lo nuevo y después se borra lo viejo. Repetirlo no duplica nada: si ya existe lo nuevo, lo viejo se ignora (por ejemplo, si quedó abierta una pestaña con la versión anterior).

### En la cuenta (`supabase/migraciones/002_semanas.sql`)
Se corre una sola vez y sirve para toda la tanda.
- `plan` suma `semana` (date, tiene que ser lunes), `porciones` (0,5 o entero de 1 a 12; por defecto 1) y `simple` (jsonb, hasta 500 letras). `franja` acepta `merienda` y `colaciones`, y `receta_id` acepta `simple:…`. La clave pasa a ser `usuario_id, semana, dia, franja, receta_id`.
- `compras` suma `semana`, que entra en la clave.
- Lo que ya hay queda en la semana actual de Argentina.
- `importar_datos` y `reemplazar_plan` aceptan las columnas nuevas. **`reemplazar_plan` pasa a borrar solo las semanas que recibe**: hoy borra el plan entero, y con historial se perderían meses.
- Las reglas de acceso (cada uno ve solo lo suyo) no cambian.
- No se exige con una regla de la base que lo `simple` tenga nombre: al cambiar solo las porciones se mandan solo esas columnas, y la base rechazaría el cambio. Si faltara, la app muestra "Colación".

**Tres problemas que aparecen con esto y hay que resolver en `nube.js`**
1. Supabase devuelve como máximo 1.000 filas por pedido, y no avisa si cortó. A unas 30 comidas por semana, se llega en menos de un año, y la app tomaría lo que falta como borrado. Se pide de a 1.000 hasta traer todo, con un orden fijo.
2. Al guardar varias filas juntas, la librería completa con vacío las columnas que a una le faltan. Cambiar el orden de una receta mientras se agrega otra le borraría las porciones. Se manda por separado cada grupo de filas con las mismas columnas.
3. `asignarOrdenes` recorre todo el plan por cada comida. Con un año de semanas se nota: se agrupan las filas una sola vez.

### Entrar con datos en el dispositivo y en la cuenta
- Las semanas que están en un solo lado se conservan siempre, como los favoritos.
- Si una semana está en los dos con distinto contenido, se pregunta con cuál seguir, en la misma ventana de hoy. Una sola respuesta vale para todas las que no coinciden.
- Si son varias, cada opción dice "23 recetas · 3 semanas" en lugar de los días.
- Las compras acompañan a la semana que se elige.

### Recetas y cuota
Solo se piden los detalles de las recetas de la semana que se ve. El calendario y "Copiar la anterior" no piden nada. Una receta vieja que ya no está en el dispositivo se vuelve a pedir, y casi siempre la responde el guardado de Vercel, que dura 30 días.

## Errores
- Si no se puede guardar en la cuenta, se vuelve a lo último guardado y se avisa, como hoy.
- Si en la cuenta o en el dispositivo hay algo que la app no entiende (una comida desconocida, porciones fuera de rango), se ignora ese valor o se usa 1 porción. No se rompe la pantalla.
- "Copiar" y "Vaciar esta semana" se pueden deshacer.

## Privacidad
`privacidad.html` cuenta que se guardan todas las semanas del plan, las porciones y las colaciones (con lo que se escriba a mano) hasta que se borren o se elimine la cuenta. Se actualiza su fecha. Nada nuevo se manda a terceros.

## Orden de trabajo
Un PR por parte, cada uno probado y usable:
1. **Semanas**, con el SQL y la forma nueva de los datos completa. Así lo del dispositivo se pasa una sola vez.
2. **Merienda, colaciones y cosas simples.**
3. **Porciones** en el plan y en compras.
4. **Receta con tus cantidades.**

El SQL lo corre el usuario antes de probar el primero, con una copia de los datos exportada desde el panel. Producción no usa la base todavía (las cuentas están apagadas), así que no se corta nada; las versiones de prueba viejas con cuentas dejan de poder guardar.

## Pruebas
- **Funciones** (`scripts/probar-*.mjs`): fechas (cambio de año, domingo a la noche, lunes a la mañana, cambio de hora), paso de los datos viejos, copiar y vaciar, porciones en macros y en compras, cantidades de las recetas contra todos los ingredientes guardados en `mocks/`, filas de la cuenta de ida y vuelta, y elección de plan con semanas repetidas y no repetidas.
- **Cuenta:** más de 1.000 filas; agregar una receta y mover otra a la vez sin perder porciones; dos dispositivos cambiando semanas distintas. `probar-rls.mjs` se corre contra Supabase después del SQL.
- **App:** con cuentas y sin cuentas, en 320, 390 y 1280 px, sin desborde, con teclado y con el botón Atrás.
- **En el iPhone**, el usuario prueba cada parte antes de su PR.

## Listo cuando
- Un plan de hoy aparece en "Esta semana" después de actualizar, sin perder nada, ni el plan ni lo tildado.
- Se puede armar la semana que viene un domingo, hacer su lista de compras, y que el lunes sea la de esta semana.
- Se puede volver a una semana de hace tres meses en pocos toques y copiarla.
- Seis empanadillas suman seis veces las calorías y los ingredientes de una.
- Una receta para 4 muestra los ingredientes para 2 sin hacer cuentas.
