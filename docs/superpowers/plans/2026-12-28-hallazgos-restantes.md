# Los 50 hallazgos que quedan, y lo que sigue: plan

> Armado el 2026-12-28. Los hallazgos (F9 y F11 a F59) son los de la segunda crítica, 26/40: `.impeccable/critique/2026-12-28T08-18-51Z__index-html.md`. Ahí está la evidencia de cada uno. F1 a F8 y F10 ya están resueltos (PR #36 a #40).

**Objetivo:** resolver los 50 y después, en este orden que eligió el usuario: abrir las cuentas, analizar la cuota de Spoonacular y darle visibilidad a la página.

**Forma de trabajo:** cinco partes con un PR cada una, desde `mejoras-critica`. El usuario prueba cada una en el link de prueba antes del PR, y mergea con "Create a merge commit".

| Parte | Hallazgos | Bocetos |
|---|---|---|
| 1. Lo que confunde o se pierde | F9, F11, F16, F17, F18, F28, F29, F33, F35, F36, F37, F41, F44, F45 (14) | no |
| 2. Teclado, lectores de pantalla y ventanas | F24, F25, F26, F27, F38, F43, F46, F47, F51, F52, F53, F55 (12) | uno |
| 3. Buscar y agregar | F13, F14, F15, F21, F22, F23, F39 (7) | dos |
| 4. Plan y compras | F19, F20, F30, F40, F42, F58 (6) | dos |
| 5. Portada, primera visita y velocidad | F12, F31, F32, F34, F48, F49, F50, F54, F56, F57, F59 (11) | dos |

## Reglas para todas las partes
- Sin librerías nuevas sin preguntar. Nombres en español, camelCase. Commits y PRs sin atribución a Claude.
- No cambian las claves ni la forma de lo guardado sin migrarlo.
- Lo que cambia cómo se ve lleva boceto (desde el 21, en `docs/bocetos/`) con la opción de dejarlo como está. Se programa la elegida.
- Todo anda con `VITE_CUENTAS` prendida y apagada.
- Si cambia lo que devuelve `/api`, cambia la versión de la dirección (por la CDN) y se confirma cuántos puntos de Spoonacular cuesta antes de programarlo.
- Antes de cada commit: todas las pruebas sin red, los dos builds y recorrido a 320, 390, 1024 y 1440 px, con teclado.

## Casos que hay que cuidar
1. **Alguien vegano o celíaco confía en el filtro**: "Vegano" filtra por dieta, y ninguna otra palabra de dieta se busca como texto suelto (parte 1).
2. **"Deshacer" después de cambiar de semana o de sección**: vuelve a la semana donde pasó, no a la que se ve (parte 1).
3. **Un peso raro pero verdadero** (primer registro después de un año): pregunta, y se puede guardar igual (parte 1).
4. **Un enlace a una receta que no existe o sin cuota**: muestra el error con "Reintentar" y deja usar la app (parte 3).
5. **Marcar varios días cuando uno ya tiene esa receta**: se agrega en los demás y el aviso dice en cuál ya estaba (parte 3).

---

# Parte 1. Lo que confunde o se pierde

- [x] **Seguridad, primero:** `npm audit fix` por `axios` (gravedad alta, lo usan las funciones de `/api`) y `vite`. Commit propio. Después, `/api/buscar` y `/api/detalle` responden igual que antes.
- [x] **F16** `api/buscar.js` y `api/_lib/dietas.js` (también cetogénica, y sin lácteos, huevo, maní o frutos secos, como intolerancias): "vegano" y "vegetariano" salen del texto y van como `diet=vegan` o `diet=vegetarian`; "sin TACC" y "sin gluten", como `diet=gluten free`. "Pollo sin gluten" busca pollo con ese filtro. El mock lleva la dieta en el nombre. Prueba de la separación, sin red.
- [x] **F11** `ModalPeso`: si el peso cambia más de 10 % respecto del registro más cercano en fecha, pregunta "¿Seguro? Son 100 kg más que el 20/12" con "Guardar igual" y "Corregir". Si ya había uno de esa fecha, el aviso dice "Reemplazamos el peso del 28/12" con "Deshacer". Pruebas en `probar-pesos.mjs`.
- [x] **F17** "Restaurar lista" devuelve lo limpiado a "Ya comprados", que es donde estaba, sin tocar lo demás, y ofrece "Deshacer". `restaurarCompras`, que borra todo, queda solo para vaciar y copiar semanas.
- [x] **F18** "Deshacer" también al mover una receta, en "Limpiar marcados" y al quitar la ★ desde Buscar.
- [x] **F41** Al tildar: "Tildaste Aceite", con "Deshacer". Tildar varias seguidas reemplaza el aviso, no los acumula.
- [x] **F29** "No pudimos cargar la receta", con "Reintentar", que conserva las porciones.
- [x] **F35** "Agregar al plan" propone la primera comida donde esa receta no está. Las que ya la tienen dicen "Ya está acá".
- [x] **F9** `paquetes.js` e `ingredientes.js`: la unidad que viene dentro del nombre ("tsp paprika") se usa como unidad; "Necesitás" se redondea a medios; las verduras no se compran en ml. Para pasar de taza a unidades hace falta el peso de cada una: solo las que se confirmen en FoodData Central. Pruebas en `probar-compras.mjs` con "Pimentón", "Cebolla de verdeo", "Pollo" y "Ajo".
- [x] **F28** `textoReceta.js`: afuera los asteriscos sueltos. Si un paso dice "los primeros 5 ingredientes", la lista va numerada. **Cambio:** la tarjeta de Buscar no avisa si faltan los pasos. Pedir ese dato sumaría cerca de 15 % de cuota a cada búsqueda, y la receta ya lo dice al abrirla.
- [x] **F33** No se muestra "45 min" cuando la receta no trae tiempo de preparación ni de cocción: es el valor de relleno de la API.
- [x] **F36, F37, F44, F45** Textos: "mail" en todos lados; "Agregar al lunes, desayuno"; la confirmación de la bienvenida en un renglón propio con ✓; en "Sexo", "La fórmula usa uno de estos dos valores".

# Parte 2. Teclado, lectores de pantalla y ventanas

- [x] **F24, F47, F46** `<main>` y "Ir al contenido" en la app, la portada, privacidad y términos; las comidas del plan son `h4`; las fotos de las tarjetas, `alt=""`. En la portada no va "Ir al contenido": no tiene un menú que saltear.
- [x] **F25, F26** Al cambiar de sección el foco va a su título. Después de mover una receta, a la receta en su lugar nuevo. No pasa al cargar la página ni abre el teclado del celular.
- [x] **F51** Lo tildado: tachado, en un gris de 4,5:1 o más, sin transparencia.
- [x] **F52, F53** La × tiene su lugar reservado en todas las ventanas y no tapa controles a 320 px ni en pantallas bajas. Su contorno de foco se ve entero.
- [x] **F43** Cargar peso: el foco va al campo, con el número seleccionado y centrado.
- [x] **F38, F55** (boceto 21) Los siete días de "Agregar al plan" entran a 320 px con 44 px de ancho, y el botón queda a la vista. "Entrá", 44 px. **Elegido: 21 C** (2026-12-29).
- [x] **F27** Preguntar de nuevo: con "reducir movimiento" activado en el teléfono, ¿se apagan la cortina, la portada y los pasos? El 2026-10-26 se eligió animar siempre. Quien no lo activa no nota diferencia. **Elegido (2026-12-29):** se apagan solo para quien lo tiene activado.

# Parte 3. Buscar y agregar

Costo en Spoonacular (documentación leída el 2026-12-29): filtrar por calorías suma 1 punto a cada búsqueda, que hoy gasta cerca de 1,5 de los 50 por día. Para tiempo y tipo de comida no figura ningún costo extra.

- [x] **F15, F39** (boceto 23, elegido B; "Dentro de mi objetivo" se ve con la cuota) Dos o tres filtros ("Hasta 30 min", "Desayuno", "Dentro de mi objetivo") que se combinan con la búsqueda, y las palabras rápidas sin cortarse a 390 px.
- [x] **Alergias e ingredientes** (boceto 22, pedido del usuario): elegir a la vista dietas, alergias (`intolerances`) y cualquier ingrediente que no se quiera (`excludeIngredients`). Comparte lugar con los filtros de F15 y F39. Siempre con el aviso de revisar los ingredientes. **Elegido: 22 D.** Las alergias propias se cargan una vez en Mi progreso y se aplican a todas las búsquedas; en Buscar, "Filtros" tiene ingredientes, dieta y alergias solo para esa búsqueda (cocinar para otra persona), y avisa si una alergia propia quedó afuera. Las alergias **se guardan en la cuenta** (decidido por el usuario): son datos de salud, así que antes de guardarlas se dice para qué se usan, y hacen falta Privacidad actualizada y un SQL nuevo (`003`) que corre el usuario antes de publicar. Los filtros de Buscar no se guardan: se borran al cerrar la app. Las recetas del inicio y las guardadas en favoritos no pasan por el filtro. Las del inicio se piden ya sin las alergias, y en Favoritos y en la receta va un aviso de revisar los ingredientes, sin esconder nada. Va en un PR propio, antes de la parte 2 (pedido del usuario). Con recetas reales se vio que Spoonacular no cuenta como lácteos a las sopas crema en lata: se sacan aparte, y el aviso de revisar los ingredientes también está en Buscar. Después de probarlo, el usuario pidió poder escribir **otra alergia** (boceto 22b A, SQL `004`).
- [x] **F21** (boceto 24, elegido C) Tocar la foto o el título abre la receta.
- [x] **F13** (boceto 25, elegido A) Después de agregar para una comida del plan: volver al plan o seguir con la próxima comida libre. Las sugerencias son del tipo de comida elegido.
- [x] **F14** (boceto 26, elegido B) Repetir una receta en varios días de una vez.
- [x] **F22** La búsqueda va en la dirección (`#/buscar/pollo`): recargar la conserva, y Atrás vuelve al mismo lugar de la página. Pruebas en `probar-ruta.mjs`.
- [x] **F23** Cada receta tiene su dirección (`#/receta/632810`): sobrevive a recargar y se puede compartir.

# Parte 4. Plan y compras

- [x] **F19, F20** (boceto 27 C) Plan en escritorio: que pese más qué se come que los números, y sin huecos entre días.
- [x] **F30** (boceto 28 A) Grupo "Seguro ya tenés" (aceite, sal, especias), aparte y sin contar en el avance.
- [x] **F40, F42, F58** (boceto 28b 1) "Limpiar marcados" no mueve la lista; los pasillos plegados se recuerdan al recargar; el detalle cortado con "…" se puede leer entero.

# Parte 5. Portada, primera visita y velocidad

Es la que más ayuda a la visibilidad: es lo primero que ve quien llega.

- [x] **F32, F34, F57** (boceto 29) La portada muestra lo propio de Mealify, "del plan a la góndola", con una lista real. Los nombres son los de la app ("zucchini") y no se cortan.
- [x] **F31** (boceto 30) Sin cuenta, el plan y la lista muestran un ejemplo que se puede recorrer. Importa para el portfolio: con las cuentas prendidas, quien no se registra no ve el planificador.
- [x] **F12** (boceto 30) El objetivo se ofrece después de agregar la primera receta, no antes. La explicación va solo en el paso 1.
- [x] **F49, F50** Pie: Privacidad siempre visible, con un texto que valga también con las cuentas apagadas. Preguntar qué mail va: el 2026-12-27 se decidió dejar el personal.
- [x] **F48, F56** Las fotos cargan al acercarse y en el tamaño en que se ven (`-90x90`, `-240x150`, `-312x231`).
- [x] **F54** Que la portada no salte al llegar la tipografía.
- [x] **F59** Bajar solo los íconos usados en lugar de Font Awesome entero. Traer los archivos de los íconos se consulta antes.

---

# Después de las cinco partes

## A. Repetir la crítica
Con las cuentas apagadas y prendidas. Lo grave que aparezca se arregla antes de abrirlas.

## B. Abrir las cuentas
Sin publicitar la página. Pasos en "Lanzamiento", `supabase/README.md`. Antes:
- [ ] **Postergado por el usuario el 2026-12-30: las cuentas se abren sin esperar esto.** Usuario: domicilio del responsable en Privacidad y registro de la base en la AAIP. Al abrir las cuentas se pueden guardar datos de otras personas, aunque la página no se publicite.
- [x] Usuario: "Password requirements" en Supabase (2026-12-30, comprobado contra la base real).
- [x] Usuario: cambiar la clave de Spoonacular (2026-12-30; producción y el `.env` de esta compu traen recetas).
- [x] Correr `probar-rls`, `probar-nube` y `probar-borrar` contra la base real (2026-12-30, las tres bien).
- [ ] Copia de seguridad: el plan gratis de Supabase no la incluye (confirmado el 2026-12-30 en su documentación, que recomienda exportar los datos cada tanto). Falta decidir cómo hacerla.
- [ ] Enterarse si algo se rompe: hoy un error en producción solo queda en los registros de Vercel.

## C. Cuota de Spoonacular
Tiene que estar resuelta antes de la visibilidad: son 50 puntos por día para todos y una búsqueda nueva gasta unos 1,6. Para decidir con números:
- Cuánto gasta una persona en una semana de uso.
- Qué permiten los términos: guardar recetas 1 hora y con permiso. Hoy se guardan 30 días.
- Opciones: plan pago, menos pedidos por búsqueda, recetas propias (etapa 4) u otra fuente.
- Un límite de pedidos por persona en `/api`: hoy cualquiera puede agotar la cuota de todos.

## D. Visibilidad
Se arma con el usuario al llegar. Punto de partida:
- **Para quién:** quienes miran el portfolio (README con capturas, LinkedIn, un video corto) y quienes buscan planificar comidas son dos públicos con caminos distintos.
- **Google:** las secciones usan `#/` en la dirección, así que solo puede aparecer la portada, no cada receta.
- **Dominio propio:** opcional y pago. También permitiría mandar los mails desde Mealify.
- **Medir visitas:** sin eso no se sabe si funciona. Si se suma, se actualiza Privacidad.
