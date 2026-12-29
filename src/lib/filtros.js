// Filtros de Buscar. Valen para lo que se busca en ese momento: no se guardan (funciones puras)
import { esOtra, nombreAlergia, ordenarAlergias, separarIngredientes, textoDeOtra } from "./alergias.js";

// Los valores también están en api/_lib/dietas.js, con el máximo de abajo
export const DIETAS = [
    { valor: "vegetariana", nombre: "Vegetariana" },
    { valor: "vegana", nombre: "Vegana" },
    { valor: "keto", nombre: "Keto" },
];

// "Hasta 30 min". Las recetas que no dicen cuánto tardan no aparecen
export const TIEMPOS = [15, 30];

export const COMIDAS = [
    { valor: "desayuno", nombre: "Desayuno" },
    { valor: "principal", nombre: "Plato principal" },
    { valor: "postre", nombre: "Postre" },
    { valor: "ensalada", nombre: "Ensalada" },
    { valor: "sopa", nombre: "Sopa" },
];

// Qué se sugiere al elegir para una comida del plan
const COMIDA_POR_FRANJA = { desayuno: "desayuno", almuerzo: "principal", merienda: "postre", cena: "principal", colaciones: "colacion" };

export const MAXIMO_INGREDIENTES = 10;

// `alergias`: null es "las propias"; una lista, las de esa búsqueda (se cocina para otra persona)
export const SIN_FILTROS = { tiempo: null, comida: null, ingredientes: [], dieta: null, alergias: null };

export const nombreTiempo = (minutos) => `Hasta ${minutos} min`;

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

// Los de una búsqueda sin texto para esa comida del plan: manda la comida elegida en los filtros
export function conSugerencia(filtros, franja) {
    return { ...filtros, comida: filtros.comida ?? COMIDA_POR_FRANJA[franja] };
}

// Devuelve la misma lista si no hay nada para sumar
export function agregarIngrediente(ingredientes, texto) {
    const todos = [...new Set([...ingredientes, ...separarIngredientes(texto)])].slice(0, MAXIMO_INGREDIENTES);
    return todos.length === ingredientes.length ? ingredientes : todos;
}

// Lo elegido para esta búsqueda, para mostrarlo y sacarlo de a uno: [{ clave, texto, sinEsto }], donde
// `sinEsto` son los filtros que quedan. Las alergias propias no están: se aplican solas
export function filtrosElegidos(filtros, propias) {
    const { aplicadas, sumadas } = repartirAlergias(filtros, propias);
    return [
        ...TIEMPOS.filter(minutos => minutos === filtros.tiempo).map(minutos => ({
            clave: `tiempo-${minutos}`, texto: nombreTiempo(minutos), sinEsto: { ...filtros, tiempo: null },
        })),
        ...COMIDAS.filter(({ valor }) => valor === filtros.comida).map(({ valor, nombre }) => ({
            clave: valor, texto: nombre, sinEsto: { ...filtros, comida: null },
        })),
        ...DIETAS.filter(({ valor }) => valor === filtros.dieta).map(({ valor, nombre }) => ({
            clave: valor, texto: nombre, sinEsto: { ...filtros, dieta: null },
        })),
        ...sumadas.map(valor => ({
            clave: valor,
            texto: `Sin ${nombreAlergia(valor)[0].toLowerCase()}${nombreAlergia(valor).slice(1)}`,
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
    const deLaLista = ordenarAlergias(aplicadas).filter(valor => !esOtra(valor));
    const excluidos = [...new Set([...filtros.ingredientes, ...aplicadas.filter(esOtra).map(textoDeOtra)])].sort();
    if (deLaLista.length > 0) parametros.set("sin", deLaLista.join());
    if (filtros.dieta != null) parametros.set("dieta", filtros.dieta);
    if (excluidos.length > 0) parametros.set("excluir", excluidos.join());
    if (filtros.tiempo != null) parametros.set("tiempo", filtros.tiempo);
    if (filtros.comida != null) parametros.set("comida", filtros.comida);
    return parametros.toString();
}
