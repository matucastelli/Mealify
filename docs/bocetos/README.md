# Bocetos de la etapa C

Las opciones que se mostraron el 2026-12-28, guardadas por si después se quiere cambiar alguna. Se abren con doble clic (hace falta internet para la tipografía y las fotos, que son enlaces a Spoonacular).

| Boceto | Elegido |
|---|---|
| 1. Agregar al plan | A: toda la elección a la vista |
| 2. Resultados | B: tiempo y calorías en etiquetas |
| 3. Planificador | B: un día por vez en el celular. **Con dudas**: la A son los siete días hacia abajo |
| 4. Lista de compras | Mezcla: pasillos que se pliegan (A) y lo marcado al final, en "Ya comprados" (B) |
| 5. Mi progreso | A: primero el peso |
| 6. Navegación | A: las cinco secciones abajo y la cuenta arriba a la derecha |
| 7. Portada | A: "Ya tengo cuenta" debajo del botón |
| 8. Logo | C: bowl con hojas. El anterior quedó en `logo-anterior.png` |
| 9. Terminaciones | A: título de Favoritos alineado con las recetas |

Para pasar el planificador a la opción A: en `src/components/Planificador.jsx`, mostrar siempre los siete días y sacar la tira de días (`plan-tira`).

## Primera tanda de arreglos (2026-12-28)

Salen de la crítica que dio 26/40.

| Boceto | Elegido |
|---|---|
| 10. Vaciar el plan | B: ícono de tacho arriba, y pregunta antes |
| 11. Calorías de un día a medio armar | A: cuánto queda y para qué comidas |
| 12. Porciones en la receta | A: recuadro antes de los ingredientes, si la receta está en el plan |
| 13. Lo tildado cuando hace falta más | B: vuelve a pendientes, con aviso y marca |
| 14. Comida elegida, al pasar a Favoritos | A: sigue a la vista |

## Segunda tanda: semanas, porciones y colaciones (2026-12-28)

La 15 y la 18 se eligieron con `prototipo-semanas-porciones.html`. El diseño completo está en `docs/superpowers/specs/2026-12-28-semanas-porciones-colaciones-design.md`.

| Boceto | Elegido |
|---|---|
| 15. Pasar a la semana que viene | C (nueva): flechas y, al tocar la fecha, un calendario del mes |
| 16. Merienda y colaciones | A: merienda fija; las colaciones se suman si se quiere |
| 17. Cargar una colación simple | A: lista de cosas comunes, y si no está se escribe |
| 18. Porciones de cada comida | C (nueva): la etiqueta se despliega ahí mismo con − y + |
| 19. La receta con tus cantidades | A: − y + al lado de "Ingredientes" |
| 20. Porciones y personas | B final: en el plan, solo lo que comés vos; en Compras, para cuántos. **Con dudas**: ver abajo |
| 21. Agregar al plan en el celular | **C, todo a la vista**, sobre A (días en dos filas) y B (días en una tira con la fecha). En escritorio, el mismo interior en una ventana centrada (`21-agregar-celular.html`) |
| 22. Alergias e ingredientes que no querés | D (nueva, idea del usuario): "Mis alergias" en Mi progreso, que se aplican solas, y "Filtros" en Buscar para esa búsqueda. Las alergias se guardan en la cuenta (`22-alergias.html`) |
| 22b. Otra alergia | A: un botón "+ Otra" al final de la lista; lo escrito queda como un botón más (`22b-otra-alergia.html`) |
| 23. Filtros con intención en Buscar | B: adentro de "Filtros", tiempo y tipo de comida (la A era una fila más, siempre a la vista; la C, dos menús) (`23-filtros-rapidos.html`) |
| 24. Tarjeta de receta | C: un solo botón, al lado de la foto; la foto y el título abren la receta (`24-tarjeta.html`) |
| 25. Después de agregar para una comida | A: pregunta si seguir con la próxima comida libre o volver al plan (`25-despues-de-agregar.html`) |
| 26. Repetir en varios días | B: marcar varios días, con "Lunes a viernes" y "Toda la semana" (`26-repetir.html`) |
| 26b. Varios días al agregar | B: un botón "Varios días"; apagado, queda como antes (`26b-varios-dias.html`) |
| 27. El plan en la compu | **C**: un día por renglón. Las otras: A, como hoy pero más compacto (es la que se ve en tablet); B, la semana como calendario (`27-plan-en-la-compu.html`) |
| 28. Lo que seguro ya tenés | **A**: arriba, en un renglón que se abre. Las otras: B, arriba siempre abierto; C, al final (`28-compras.html`) |
| 28b. El detalle cortado en Compras | **1**: entero, en más renglones. La otra: 2, resumido y se abre (`28-compras.html`) |
| 27b. Los íconos que tapan el nombre | **A**: flotan sobre el borde de arriba de la tarjeta. La otra: B, un botón de tres puntos con menú (`27b-tarjeta-del-plan.html`) |
| 27c. Cerrar las porciones | **1**: un botón "Listo". La otra: 2, una × en la esquina (`27b-tarjeta-del-plan.html`) |
| 29. La portada | C, se puede probar ahí mismo, pero con el planificador de protagonista: ver 29b. Las otras: A, el plan y su lista juntos; B, la lista como protagonista (`29-portada.html`) |
| 29b. La portada con el plan | **A**: el texto al costado, con la **frase 2** ("Todas tus comidas de la semana, en un solo plan"). La otra: B, el texto arriba y el plan a todo el ancho; y las frases 1 y 3 (`29b-portada-con-plan.html`, se puede tocar) |
| 30. Plan y Compras sin cuenta | **A**: un ejemplo que se recorre. La otra: B, el ejemplo de fondo (`30-primera-visita.html`) |
| 30b. Cuándo ofrecer el objetivo | **1**: una tarjeta en el plan. La otra: 2, la ventana de hoy, más tarde (`30-primera-visita.html`) |
| 31. Tildar en Compras, en el celular | **A**: en el mismo renglón, con "Deshacer". Las otras: B, un aviso más chico; C, arriba con el avance; D, como estaba (`31-aviso-y-enlaces.html`) |
| 31b. Privacidad y Contacto en la app | **1**: al pie de todas las secciones. Las otras: 2, en Mi progreso y en el menú de la cuenta; 3, solo en la portada (`31-aviso-y-enlaces.html`) |
| 32. Usar la app sin cuenta | **C**: dejarlo como está (se busca y se ven recetas; Plan y Compras son un ejemplo). Las otras: A, todo sin cuenta y una tarjeta que ofrece crearla; B, lo mismo con un renglón chico (`32-sin-cuenta-y-ayuda.html`) |
| 32b. "¿Cómo funciona?" | **1**: un enlace que abre todo junto. Las otras: 2, un "?" al lado de cada cosa; 3, sin explicación (`32-sin-cuenta-y-ayuda.html`) |
| 33. La cabecera de Compras en el celular | **A**, todo a la vista en renglones bajos, pero con "¿Cómo funciona?" arriba y "Compartir". La otra: B, dos botones que se abren (`33-compras.html`) |
| 33b. Agregar cosas propias a Compras | **2**, un campo al final. La otra: 1, un botón arriba (`33-compras.html`). Ver 33d |
| 33c. Todo comprado | **1**: un cierre "¡Listo!" y lo comprado plegado. La otra: 2, solo una frase arriba. El mensaje de "Compartir", aprobado como está (`33-compras.html`) |
| 33d. La 33 y la 33b juntas | **D**, agregar al final. Las otras: E, en el primer renglón de la lista; F, en un renglón con "Compartir" (`33d-compras-junto.html`) |
| 34. Repetir, mover y quitar, en la compu | **A**: tres puntos siempre a la vista, y los íconos al pasar el mouse. Las otras: B, los tres íconos siempre; C, como estaba (`34-plan-compu.html`) |
| 34b. El "+" para sumar otra comida | **1**: "+ Otra" debajo de la tarjeta. La otra: 2, un "+" al costado (`34-plan-compu.html`) |
| 35. Ver la semana entera en el celular | **A**: dos vistas, "Día" y "Semana". La otra: B, la semana debajo del día (`35-plan-celular.html`) |
| 35b. Las comidas vacías en el celular | **1**: "+ Agregar" en el renglón del título. El usuario no la nombró: se hizo así porque el 35c, que aprobó, ya la mostraba (`35-plan-celular.html`) |
| 35c. "Vaciar" con texto y el camino a la lista | Aprobado como está (`35-plan-celular.html`) |
| 36. Las recetas que ya están en el plan | **A**: dice cuándo, y el botón pasa a "Agregar otra vez". La otra: B, una marca sobre la foto (`36-en-tu-plan.html`) |
| 36b. Al abrir una que ya está en el plan | **1**: dice dónde está, con "Repetir" y "Mover". La otra: 2, solo dice dónde está (`36-en-tu-plan.html`) |
| 37. Dónde usar el naranja | **B**: los títulos y las barras siguen en naranja; las cantidades pasan a negro y los íconos de adorno a gris. Las otras: A, también los títulos en negro; C, como estaba (`37-color.html`) |
| 38. Las tarjetas en la compu | **A**: la foto a lo ancho y la ★ encima, en un círculo blanco. Las otras: B, la ★ al lado del nombre; C, como estaba (`38-tarjetas.html`) |
| 38b. Las tarjetas en el celular | **1**: como están, con la foto al costado. La otra: 2, la foto a lo ancho (`38-tarjetas.html`). Al probarlo no le gustó la foto: la cambió en el 41 |
| 38c. Mientras se buscan las recetas | **Sí**: tarjetas vacías con la misma forma (`38-tarjetas.html`) |
| 39. El encabezado del celular | **A**: logo y nombre juntos a la izquierda (`39-encabezado-celular.html`) |
| 39b. El encabezado al bajar | **1**: se esconde y vuelve apenas se sube (`39-encabezado-celular.html`) |
| 39c. Ventanas y márgenes en el celular | **Sí**: todas suben desde abajo, y 16 px de margen en todas las secciones (`39-encabezado-celular.html`) |
| 40. Las últimas búsquedas | **1**: las últimas tres, debajo del campo al tocarlo (`40-ultimas-busquedas.html`) |
| 41. La foto de las recetas en el celular | **A, sin estar seguro**: cuadrada, siempre igual, con el botón abajo a lo ancho. La otra: B, a lo ancho como en la compu (`41-foto-celular.html`) |
| 42. La barra de abajo con la letra al doble | **A**: los nombres crecen hasta donde entran (`42-letra-grande.html`) |
| 42b. La tira de días con la letra al doble | **1**: solo la inicial y el número (`42-letra-grande.html`) |
| 42c. La compu con la letra al doble | **Sí**: el menú baja a un segundo renglón y el plan pasa a tarjetas (`42-letra-grande.html`) |
| 43. Abrir la app sin internet | **A**: un aviso gris debajo del encabezado, que se va solo (`43-sin-conexion.html`) |
| 44. La imagen para compartir | **A**: el plan y la lista, con platos dibujados (no se pueden usar las fotos de Spoonacular). Las otras: B, la app en el celular; C, la semana en naranja (`44-imagen-compartir.html`) |

La 20 (`20-porciones-y-personas.html`) quedó con dudas y puede cambiar. Las otras opciones del mismo archivo: A, las personas se eligen en el plan; C, "Los demás comen: 1 porción / lo mismo que yo"; D, una cantidad para vos y otra para los demás. La C y la D guardan un dato más por comida, así que necesitan un cambio en la base. En la app, "Cocino para 2 personas" pasó a "¿Para cuántos comprás?" y el aviso de porción chica va debajo de los botones, para que no se corran al tocarlos.
