// Cada sección tiene su dirección ("#/favoritos"), así se puede enlazar, recargar y volver atrás.
// Sin sección es la portada. `corto` e `icono` son los de la barra de abajo del celular
export const SECCIONES = [
    { seccion: "buscar", nombre: "Buscar", corto: "Buscar", icono: "fa-magnifying-glass" },
    { seccion: "favoritos", nombre: "Favoritos", corto: "Favoritos", icono: "fa-star" },
    { seccion: "planificador", nombre: "Planificador", corto: "Plan", icono: "fa-calendar-week" },
    { seccion: "compras", nombre: "Lista de compras", corto: "Compras", icono: "fa-basket-shopping" },
    { seccion: "progreso", nombre: "Mi progreso", corto: "Progreso", icono: "fa-chart-line" },
];

export function hashDeSeccion(seccion) {
    return `#/${seccion}`;
}

// null si la dirección no es la de una sección
export function seccionDesdeHash(hash) {
    return SECCIONES.find(({ seccion }) => hashDeSeccion(seccion) === hash)?.seccion ?? null;
}

export function tituloDeSeccion(seccion) {
    const nombre = SECCIONES.find(s => s.seccion === seccion)?.nombre;
    return nombre == null ? "Mealify" : `${nombre} · Mealify`;
}
