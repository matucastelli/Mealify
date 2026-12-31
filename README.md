# 🍽️ Mealify

App web para planificar las comidas de la semana. Buscás recetas en español, las ponés en el plan y la lista de compras se arma sola, con las cantidades en los paquetes que venden en el súper.

**🔗 [Probala en mealify-mtt.vercel.app](https://mealify-mtt.vercel.app/)** (se puede recorrer sin crear una cuenta)

![Mealify: todas tus comidas de la semana, en un solo plan](public/compartir.png)

## Cómo se ve

El plan de la semana en la compu, con las calorías de cada día contra el objetivo:

![Plan de la semana en la compu: siete días con desayuno, almuerzo, merienda, cena y colaciones](docs/capturas/plan.png)

En el celular, el día, la lista de compras y una receta:

![Tres pantallas del celular: el plan de un día, la lista de compras y una receta con sus calorías](docs/capturas/celular.png)

<sub>En las capturas, las fotos de las recetas están reemplazadas por dibujos.</sub>

## Qué hace

- **Recetas en español**, con filtros por tiempo, dieta, tipo de comida, ingredientes y alergias. Las alergias se cargan una vez y se sacan de todas las búsquedas.
- **Plan semanal** con arrastrar y soltar en la compu y un día por vez en el celular. Se puede repetir, mover, deshacer y copiar una semana ya armada.
- **Lista de compras** que junta los ingredientes de todas las recetas, los separa por pasillo y se comparte por mensaje.
- **Calorías y macros** por receta y por día, comparados con un objetivo propio, y registro de peso.
- **Cuentas** con Google o email, con los mismos datos en todos los dispositivos. Se pueden borrar con todo lo guardado.
- **Sin conexión:** la app abre igual, y los cambios se suben a la cuenta cuando vuelve internet.

## Decisiones técnicas

- **React y nada más en la interfaz.** Sin librerías de componentes, de rutas ni de estado. Los componentes, los hooks, la navegación (con la History API) y el arrastrar y soltar son propios.
- **Las claves de Spoonacular y DeepL nunca llegan al navegador.** Las recetas se piden a través de funciones serverless propias, que además traducen la búsqueda al inglés y la receta al español.
- **Cada persona ve solo sus datos.** Los permisos están en la base (Row Level Security de Postgres), no solo en la app, y tienen su propia prueba.
- **Funciona primero en el dispositivo.** La app lee de `localStorage` y abre al instante; una capa aparte lo mantiene igual a la cuenta, también con cambios hechos sin conexión. Si el almacenamiento está lleno, bloqueado o dañado, sigue andando y avisa.
- **La lista de compras piensa en el súper.** Junta sinónimos, pasa medidas de Estados Unidos a gramos y convierte cantidades en paquetes: "18 dientes de ajo" son 2 cabezas.
- **Accesible.** Se puede usar con el teclado, respeta "reducir movimiento" y se prueba con la letra al 200 % en cuatro anchos de pantalla.

## Tecnologías

React 19 · Vite · CSS propio · funciones serverless en Vercel (Node.js) · Supabase (Postgres y cuentas) · [Spoonacular API](https://spoonacular.com/food-api) para las recetas · DeepL para las traducciones

## Cómo correrla en tu compu

1. Cloná el repositorio e instalá las dependencias:
   ```bash
   git clone https://github.com/matucastelli/Mealify.git
   cd Mealify
   npm install
   ```
2. Creá un archivo `.env` en la raíz con tu clave de Spoonacular (gratis en [spoonacular.com/food-api](https://spoonacular.com/food-api)):
   ```
   SPOONACULAR_KEY=tu_clave
   ```
   Opcionales: `DEEPL_KEY`, para traducir las recetas, y `VITE_CUENTAS=si` con las tres claves de Supabase, para las cuentas (ver [supabase/README.md](supabase/README.md)).
3. Levantá la app, que incluye las funciones de `/api`:
   ```bash
   npm run dev
   ```

En desarrollo, cada respuesta de Spoonacular se guarda en `mocks/` y después se lee de ahí, para no gastar la cuota diaria. Con `FORCE_REAL=true` en el `.env` se vuelve a pedir.

Las pruebas son guiones de Node, sin librerías: `node scripts/probar-plan.mjs`, por ejemplo.

## Cómo está organizado

```
├── src/
│   ├── App.jsx        # Estado de la app y conexión entre secciones
│   ├── components/    # Pantallas, tarjetas y ventanas
│   ├── hooks/         # Plan, compras, favoritos, sesión, búsqueda y navegación
│   ├── lib/           # Lógica sin interfaz: compras, macros, semanas, sincronización
│   └── sin-conexion.js  # Service worker
├── api/               # Funciones serverless: recetas, traducción, cuentas y errores
├── supabase/          # Tablas, permisos y plantillas de mail
├── scripts/           # Pruebas
└── docs/              # Bocetos, planes y bitácora del proyecto
```

## Autor

**Matías Castelli**, estudiante de Ingeniería en Informática (UADE)

[GitHub](https://github.com/matucastelli) · [LinkedIn](https://www.linkedin.com/in/matias-castelli-68a2342a2) · castellimatias5@gmail.com

Proyecto hecho para portfolio y aprendizaje. Algunas calorías de comidas sin receta salen de FoodData Central (USDA) y de Open Food Facts (ODbL).
