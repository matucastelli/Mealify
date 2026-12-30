import { adaptarReceta } from "./textoReceta.js";

// Si falla la red o el servidor, las funciones lanzan un error; así quien llama puede
// distinguir "no hubo respuesta" de "la respuesta vino vacía". `sinConexion` en el error: el
// pedido no llegó al servidor. Si llegó y tarda demasiado, es una falla nuestra.
const ESPERA_MAXIMA_MS = 15000;

async function pedirJson(url) {
    let respuesta;
    try {
        // Los navegadores de antes de 2022 no lo tienen: ahí se espera sin límite
        respuesta = await fetch(url, { signal: AbortSignal.timeout?.(ESPERA_MAXIMA_MS) });
    } catch (causa) {
        if (causa.name === "TimeoutError") throw new Error(`Demasiada espera al pedir ${url}`, { cause: causa });
        throw Object.assign(new Error(`Sin conexión al pedir ${url}`, { cause: causa }), { sinConexion: true });
    }
    if (!respuesta.ok) {
        throw new Error(`Error ${respuesta.status} al pedir ${url}`);
    }
    return respuesta.json();
}

// Diez recetas a partir de `desde`, y cuántas hay en total. `filtros` es lo que arma parametrosDeFiltros. `v=3`: desde que "vegano" o
// "sin TACC" filtran por dieta. La CDN guarda cada dirección 30 días
export async function buscarRecetas(query, desde = 0, filtros = "") {
    const datos = await pedirJson(`/api/buscar?query=${encodeURIComponent(query)}&desde=${desde}&v=3${filtros && `&${filtros}`}`);
    const recetas = (datos.results ?? []).map(adaptarReceta);
    return { recetas, total: datos.totalResults ?? recetas.length };
}

// `v=2`: desde que el detalle trae macros. La CDN de Vercel guarda cada URL 30 días,
// así no devuelve las respuestas viejas sin macros
export async function obtenerDetalleReceta(id) {
    const receta = await pedirJson(`/api/detalle?id=${encodeURIComponent(id)}&v=2`);
    return receta.id == null ? null : adaptarReceta(receta);
}
