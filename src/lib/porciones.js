// Las porciones que se pueden elegir para cada comida del plan: las que come quien usa la app
export const PASOS_PORCIONES = [0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// `paso` es 1 o -1. null si ya está en el límite
export function siguientePorcion(porciones, paso) {
    return PASOS_PORCIONES[PASOS_PORCIONES.indexOf(porciones) + paso] ?? null;
}

const numero = (porciones) => porciones === 0.5 ? "½" : porciones.toLocaleString("es-AR");

export function textoPorciones(porciones) {
    return `${numero(porciones)} ${porciones <= 1 ? "porción" : "porciones"}`;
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

// Aviso de la receta cuando rinde para otra cantidad que la que se compra

const FRACCIONES = { 2: "usá la mitad", 3: "usá un tercio", 4: "usá un cuarto" };
const VECES = { 2: "usá el doble", 3: "usá el triple" };

// Qué hacer con las cantidades de la receta, o "" si no da una cuenta redonda
function proporcion(rinde, necesarias) {
    const partes = rinde / necesarias;
    const veces = necesarias / rinde;
    if (Number.isInteger(partes)) return FRACCIONES[partes] ?? `dividilas por ${partes}`;
    if (Number.isInteger(veces)) return VECES[veces] ?? `multiplicalas por ${veces}`;
    return "";
}

// { rinde, lista } con las dos frases, o null si no hace falta avisar. `necesarias` son
// las que se compran, o null si la receta no se abrió desde el plan
export function avisoPorciones(rinde, necesarias) {
    if (!(rinde > 0) || necesarias == null || rinde === necesarias) return null;
    const cuenta = proporcion(rinde, necesarias);
    return {
        rinde: `Estas cantidades son para ${textoPorciones(rinde)}.`,
        lista: `Tu lista de compras está calculada para ${numero(necesarias)}${cuenta && `: ${cuenta}`}.`,
    };
}
