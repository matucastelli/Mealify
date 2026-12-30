// Las porciones que se pueden elegir para cada comida del plan: las que come quien usa la app. Más allá de 3, media
// porción cambia poco y sumaría toques
export const PASOS_PORCIONES = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// `paso` es 1 o -1. null si ya está en el límite
export function siguientePorcion(porciones, paso) {
    return (paso > 0 ? PASOS_PORCIONES.find(otras => otras > porciones) : PASOS_PORCIONES.findLast(otras => otras < porciones)) ?? null;
}

// 0,5 → "½"; 4,5 → "4½"
export const numeroDePorciones = (porciones) => Number.isInteger(porciones) ? String(porciones) : `${Math.floor(porciones) || ""}½`;

export function textoPorciones(porciones) {
    return `${numeroDePorciones(porciones)} ${porciones <= 1 ? "porción" : "porciones"}`;
}

// Hay recetas en las que una porción es una sola pieza (una empanadilla). Las calorías solas no alcanzan
// para saberlo, porque una sopa también es liviana: además, se tienen que comer varias
const PIEZAS_DESDE = 3;
const CALORIAS_PIEZA = 200;

export function esPorcionChica(porciones, calorias) {
    return porciones >= PIEZAS_DESDE && calorias != null && calorias < CALORIAS_PIEZA;
}

// Las que hay que cocinar de una comida: lo de cada uno en el plan es solo suyo, y los demás comen una
// porción o, si es chica, lo mismo. `calorias` son las de una porción
export function porcionesACocinar(porciones, personas, calorias) {
    return porciones + (personas - 1) * (esPorcionChica(porciones, calorias) ? porciones : 1);
}

// Las de la receta abierta, de a una: 12 porciones para 12 personas son 144. null si ya está en el límite.
// Si empezó en 4½, pasa al entero de al lado
export const MAX_PARA_COCINAR = 144;

export function siguienteParaCocinar(porciones, paso) {
    const nuevas = paso > 0 ? Math.floor(porciones) + 1 : Math.ceil(porciones) - 1;
    return nuevas < 1 || nuevas > MAX_PARA_COCINAR ? null : nuevas;
}
