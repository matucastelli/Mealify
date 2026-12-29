// Filtros de Buscar. Valen para lo que se busca en ese momento: no se guardan (funciones puras)
import { ALERGIAS, ordenarAlergias } from "./alergias.js";

// Los valores también están en api/_lib/dietas.js, con los máximos de abajo
export const DIETAS = [
    { valor: "vegetariana", nombre: "Vegetariana" },
    { valor: "vegana", nombre: "Vegana" },
    { valor: "keto", nombre: "Keto" },
];

export const MAXIMO_INGREDIENTES = 10;
export const LARGO_INGREDIENTE = 40;

// `alergias`: null es "las propias"; una lista, las de esa búsqueda (se cocina para otra persona)
export const SIN_FILTROS = { ingredientes: [], dieta: null, alergias: null };

// Las que se sacan de la búsqueda, las propias que quedaron afuera y las que se sumaron
export function repartirAlergias({ alergias }, propias) {
    const aplicadas = alergias ?? propias;
    return {
        aplicadas,
        propias: propias.filter(alergia => aplicadas.includes(alergia)),
        ignoradas: propias.filter(alergia => !aplicadas.includes(alergia)),
        sumadas: aplicadas.filter(alergia => !propias.includes(alergia)),
    };
}

// Si quedan igual que las propias vuelve a null: así, si se cambian en Mi progreso, cambian acá
export function conAlergias(filtros, alergias, propias) {
    const ordenadas = ordenarAlergias(alergias);
    return { ...filtros, alergias: ordenadas.join() === ordenarAlergias(propias).join() ? null : ordenadas };
}

// "  Sin Cebolla, " → "cebolla". Sin letras no hay ingrediente
export function limpiarIngrediente(texto) {
    const limpio = texto.toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ").trim().replace(/^sin /, "").slice(0, LARGO_INGREDIENTE).trim();
    return /\p{L}/u.test(limpio) ? limpio : "";
}

// Devuelve la misma lista si no hay nada para sumar
export function agregarIngrediente(ingredientes, texto) {
    const nuevo = limpiarIngrediente(texto);
    return nuevo === "" || ingredientes.includes(nuevo) || ingredientes.length >= MAXIMO_INGREDIENTES ? ingredientes : [...ingredientes, nuevo];
}

// Lo elegido para esta búsqueda, para mostrarlo y sacarlo de a uno: [{ clave, texto, sinEsto }], donde
// `sinEsto` son los filtros que quedan. Las alergias propias no están: se aplican solas
export function filtrosElegidos(filtros, propias) {
    const { aplicadas, sumadas } = repartirAlergias(filtros, propias);
    return [
        ...DIETAS.filter(({ valor }) => valor === filtros.dieta).map(({ valor, nombre }) => ({
            clave: valor, texto: nombre, sinEsto: { ...filtros, dieta: null },
        })),
        ...ALERGIAS.filter(({ valor }) => sumadas.includes(valor)).map(({ valor, nombre }) => ({
            clave: valor,
            texto: `Sin ${nombre[0].toLowerCase()}${nombre.slice(1)}`,
            sinEsto: conAlergias(filtros, aplicadas.filter(alergia => alergia !== valor), propias),
        })),
        ...filtros.ingredientes.map(ingrediente => ({
            clave: `ingrediente-${ingrediente}`,
            texto: `Sin ${ingrediente}`,
            sinEsto: { ...filtros, ingredientes: filtros.ingredientes.filter(otro => otro !== ingrediente) },
        })),
    ];
}

// Lo que se agrega a la dirección de /api/buscar. Siempre en el mismo orden: la CDN guarda cada dirección, y
// así dos búsquedas iguales no gastan cuota dos veces
export function parametrosDeFiltros(filtros, propias) {
    const { aplicadas } = repartirAlergias(filtros, propias);
    const parametros = new URLSearchParams();
    if (aplicadas.length > 0) parametros.set("sin", ordenarAlergias(aplicadas).join());
    if (filtros.dieta != null) parametros.set("dieta", filtros.dieta);
    if (filtros.ingredientes.length > 0) parametros.set("excluir", [...filtros.ingredientes].sort().join());
    return parametros.toString();
}
