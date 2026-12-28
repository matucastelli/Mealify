// Cada sección tiene su dirección ("#/favoritos"), así se puede enlazar, recargar y volver atrás.
// Sin sección es la portada
export const SECCIONES = [
    { seccion: "buscar", nombre: "Buscar" },
    { seccion: "favoritos", nombre: "Favoritos" },
    { seccion: "planificador", nombre: "Planificador" },
    { seccion: "compras", nombre: "Lista de compras" },
    { seccion: "progreso", nombre: "Mi progreso" },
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
