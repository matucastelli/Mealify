# 🍽️ Mealify

Aplicación web para buscar recetas, guardar tus favoritas y planificar tus comidas de la semana con drag & drop.

**🔗 Demo en vivo:** [mealify-mtt.vercel.app](https://mealify-mtt.vercel.app/)

![Mealify: todas tus comidas de la semana, en un solo plan](public/compartir.png)

## Funcionalidades

- **Búsqueda de recetas** — consulta en tiempo real a la [Spoonacular API](https://spoonacular.com/food-api) a través de funciones serverless propias (la API key nunca se expone en el cliente), con manejo de errores y estados de carga.
- **Favoritos** — guardá tus recetas preferidas.
- **Cuentas** — ingreso con Google o con email, y tus datos en todos tus dispositivos (Supabase, con permisos por usuario en la base). `localStorage` queda como copia, para que la app abra al instante. Se puede borrar la cuenta con todos sus datos. Se prenden con una variable de entorno.
- **Macros y objetivo diario** — calorías, proteínas, grasas y carbohidratos por receta y por día, comparados con tu objetivo, y registro de peso.
- **Planificador semanal** — organizá desayuno, almuerzo, merienda, cena y colaciones para los 7 días de cada semana, con:
  - Lista de comidas sin receta (una banana, un yogur) con sus calorías, que salen de FoodData Central (USDA) y de Open Food Facts (ODbL), o escritas a mano
  - Calendario para planificar las semanas que vienen y volver a las anteriores, y copiar una semana ya armada
  - En el celular, un día por vez o la semana en resumen; en escritorio, los siete días, con drag & drop para mover recetas entre franjas y días.
  - Cuántas porciones comés en cada comida, desde media hasta 12: ajustan las calorías del día y la lista de compras.
  - En cada receta, los ingredientes con las cantidades para las porciones que vas a cocinar.
  - Repetir o mover una receta a otro día o a otra semana, y vaciar el plan (pregunta antes), con opción de deshacer.
  - Las recetas que ya están en el plan lo dicen en Buscar, en Favoritos y al abrirlas.
  - Validación de duplicados (no podés asignar la misma receta dos veces al mismo día/franja).
  - Resaltado visual de la zona de destino mientras arrastrás.
- **Lista de compras** — genera automáticamente los ingredientes de todo el plan semanal, agrupa cantidades repetidas de un mismo ingrediente entre recetas distintas, los separa en pasillos que se pliegan y pasa lo marcado a "Ya comprados". Se le agregan cosas a mano (papel, pan) y se comparte por mensaje.
- **Landing page** — sección de presentación con animaciones de scroll, mockup de la app con imágenes reales, y diseño responsive.
- **Sin conexión** — la app abre sin internet y deja seguir usando lo que ya está en el dispositivo; con cuenta, los cambios se suben cuando vuelve la conexión.
- **Últimas búsquedas** — al tocar el buscador aparecen las últimas tres. Quedan solo en el dispositivo y se pueden borrar.
- **Estado inicial inteligente** — la sección de búsqueda abre con recetas que cambian cada día, para que nunca se sienta vacía.
- **Header sticky** y microinteracciones (hover, transiciones) en toda la interfaz.

## 🛠️ Stack técnico

- **React + Vite** — componentes y hooks propios, sin router ni librerías de estado.
- **CSS3** — una hoja de estilos global, sin preprocesadores.
- **Vercel Serverless Functions (Node.js)** — actúan como proxy hacia Spoonacular, manteniendo la API key solo en el servidor.
- **[Supabase](https://supabase.com)** — cuentas y base de datos Postgres con Row Level Security.
- **[Spoonacular API](https://spoonacular.com/food-api)** — fuente de datos de recetas.
- **Font Awesome** — iconografía (solo los íconos que usa la app, en `iconos.css`).
- **Google Fonts** — Poppins.
- **Deploy:** Vercel.

## 📁 Estructura del proyecto

```
Mealify/
├── index.html           # Shell de Vite (monta React en #root)
├── privacidad.html      # Página de privacidad
├── terminos.html        # Términos de uso
├── style.css
├── vite.config.js       # Los plugins que sirven /api en desarrollo y arman /sw.js
├── public/              # Logo, íconos e imagen para compartir
├── api/
│   ├── buscar.js        # Proxy a Spoonacular complexSearch
│   ├── detalle.js       # Proxy a Spoonacular recipe information
│   ├── cuenta.js        # Borra la cuenta de la sesión
│   ├── mantener.js      # Consulta diaria para que Supabase no pause el proyecto
│   └── _lib/
│       └── mock.js      # Cache de respuestas en desarrollo (ver "Nota técnica" abajo)
├── supabase/            # SQL de las tablas y permisos, plantillas de mail
├── scripts/             # Pruebas (node scripts/probar-*.mjs)
├── mocks/               # Respuestas de Spoonacular cacheadas para desarrollo
└── src/
    ├── main.jsx         # Punto de entrada
    ├── sin-conexion.js  # Service worker: guarda la app para abrirla sin internet
    ├── App.jsx          # Estado de la app y composición de secciones
    ├── components/      # Landing, Header, Buscar, Favoritos, Planificador, ListaCompras, modales
    ├── hooks/           # useFavoritos, usePlanSemanal, useCompras, useRecetasDetalle
    └── lib/
        ├── api.js       # Llamadas fetch a los endpoints propios (/api/buscar, /api/detalle)
        ├── almacen.js   # localStorage a prueba de fallas (bloqueado, lleno o con datos dañados)
        ├── storage.js   # Persistencia en localStorage (favoritos, plan, lista de compras)
        ├── sincronizar.js # Mantiene iguales localStorage y la cuenta
        ├── migracion.js # Pasa a la cuenta los datos que ya había en el dispositivo
        └── listaCompras.js # Agrupa los ingredientes del plan semanal
```

## 👤 Autor

**Matías Castelli**
Estudiante de Ingeniería en Informática (UADE)

- GitHub: [@matucastelli](https://github.com/matucastelli)
- LinkedIn: [matias-castelli](https://www.linkedin.com/in/matias-castelli-68a2342a2)
- Email: castellimatias5@gmail.com

## 📄 Licencia

Proyecto realizado con fines de portfolio y aprendizaje.

## Cómo correr en local

1. Cloná el repo e instalá las dependencias:
   ```bash
   git clone https://github.com/matucastelli/Mealify.git
   cd Mealify
   npm install
   ```
2. Creá un archivo `.env` en la raíz con tu API key de Spoonacular (gratis en [spoonacular.com/food-api](https://spoonacular.com/food-api)):
   ```
   SPOONACULAR_KEY=tu_api_key
   ```
   Opcional, para prender las cuentas: `VITE_CUENTAS=si` y las tres claves de Supabase (ver [supabase/README.md](supabase/README.md)).
3. Levantá el servidor de desarrollo (sirve la app y también los endpoints de `/api`):
   ```bash
   npm run dev
   ```

**Nota técnica:** en desarrollo, la primera vez que se pide una búsqueda o una receta se llama a la API real y la respuesta se guarda en `mocks/`; las siguientes veces se lee de ahí, para no agotar la cuota diaria del plan free (50 puntos/día). Para forzar una llamada real ignorando el mock guardado, agregá `FORCE_REAL=true` al `.env`.