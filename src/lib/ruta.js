// Cada sección tiene su dirección ("#/favoritos"), así se puede enlazar, recargar y volver atrás. También cada
// búsqueda ("#/buscar/pollo") y cada receta ("#/receta/632810").
// Sin sección es la portada. `corto` e `icono` son los de la barra de abajo del celular
export const SECCIONES = [
    { seccion: "buscar", nombre: "Buscar", corto: "Buscar", icono: "fa-magnifying-glass" },
    { seccion: "favoritos", nombre: "Favoritos", corto: "Favoritos", icono: "fa-star" },
    { seccion: "planificador", nombre: "Plan", corto: "Plan", icono: "fa-calendar-week" },
    { seccion: "compras", nombre: "Compras", corto: "Compras", icono: "fa-basket-shopping" },
    { seccion: "progreso", nombre: "Mi progreso", corto: "Progreso", icono: "fa-chart-line" },
];

export const MAXIMO_BUSQUEDA = 80;

// Un lugar es { seccion, termino }. `termino` es lo que se buscó: solo va en la dirección de Buscar
export function hashDeLugar({ seccion, termino }) {
    return seccion === "buscar" && termino ? `#/buscar/${encodeURIComponent(termino)}` : `#/${seccion}`;
}

// null si la dirección no es la de una sección
export function lugarDesdeHash(hash) {
    const busqueda = hash.match(/^#\/buscar\/([^/]+)$/);
    if (busqueda) return { seccion: "buscar", termino: recortar(decodificar(busqueda[1])) };
    const seccion = SECCIONES.find(({ seccion }) => `#/${seccion}` === hash)?.seccion;
    return seccion == null ? null : { seccion, termino: "" };
}

// Por letras enteras: un emoji cortado al medio no se puede volver a poner en la dirección
const recortar = (texto) => [...texto.trim()].slice(0, MAXIMO_BUSQUEDA).join("").trim();

// Una dirección escrita a mano o cortada puede no poder leerse
function decodificar(texto) {
    try {
        return decodeURIComponent(texto);
    } catch {
        return "";
    }
}

export function hashDeReceta(id) {
    return `#/receta/${id}`;
}

// El id como string, o null
export function recetaDesdeHash(hash) {
    return hash.match(/^#\/receta\/(\d+)$/)?.[1] ?? null;
}

// `receta` es el título de la que está abierta, si hay
export function tituloDeLugar({ seccion, termino }, receta) {
    const nombre = receta ?? (seccion === "buscar" && termino ? `Buscar: ${termino}` : SECCIONES.find(s => s.seccion === seccion)?.nombre);
    return nombre == null ? "Mealify" : `${nombre} · Mealify`;
}
