import { obtenerDetalleReceta } from "./api.js";
import { adaptarReceta } from "./textoReceta.js";

// Cache de detalles de recetas compartido por toda la app y guardado en localStorage,
// para no volver a pedir (y gastar cuota de Spoonacular) cada vez que se recarga la página.
// La clave cambia cuando cambia lo que trae cada receta (traducción, pasos traducidos, macros):
// los caches viejos se descartan y las recetas se vuelven a pedir
const CLAVE_STORAGE = "cacheRecetasEs3";
const CLAVES_VIEJAS = ["cacheRecetas", "cacheRecetasEs", "cacheRecetasEs2"];
// Alcanza para pasar de una semana a otra sin volver a pedirlas
const MAXIMO_GUARDADAS = 150;

try {
    CLAVES_VIEJAS.forEach(clave => localStorage.removeItem(clave));
} catch {
    // localStorage no disponible
}

// Lo que ya se sabe de las que se agregaron al plan desde una tarjeta: { id, title, image, macros }. El plan las
// muestra aunque el detalle no cargue (por ejemplo, sin cuota). No tienen ingredientes, y las que se
// agregaron desde las recetas iniciales o desde Favoritos tampoco `macros`
const CLAVE_CONOCIDAS = "recetasConocidas";
const conocidas = new Map(leerConocidas());

function leerConocidas() {
    try {
        const guardadas = JSON.parse(localStorage.getItem(CLAVE_CONOCIDAS));
        return Array.isArray(guardadas) ? guardadas : [];
    } catch {
        return [];
    }
}

export function recordarReceta({ id, title, image, macros }) {
    const clave = String(id);
    macros ??= conocidas.get(clave)?.macros;
    // Al final: se descartan las más viejas
    conocidas.delete(clave);
    conocidas.set(clave, { id, title, image, macros });
    try {
        localStorage.setItem(CLAVE_CONOCIDAS, JSON.stringify([...conocidas].slice(-MAXIMO_GUARDADAS)));
    } catch {
        // Igual que arriba: sigue en memoria
    }
}

export const leerConocida = (id) => conocidas.get(String(id));

const cacheRecetas = new Map(leerGuardadas());
const pedidosEnCurso = new Map();
// Ids cuyo último pedido falló (red o servidor). Salen recién cuando otro pedido anda
const fallidas = new Set();

function leerGuardadas() {
    try {
        const datosGuardados = localStorage.getItem(CLAVE_STORAGE);
        // Las guardadas antes de adaptar los textos se adaptan al leerlas, sin volver a pedirlas
        return datosGuardados == null ? [] : JSON.parse(datosGuardados).map(([id, receta]) => [id, adaptarReceta(receta)]);
    } catch {
        return [];
    }
}

function guardar() {
    // Las que quedaron en inglés (DeepL falló) no se guardan, así se vuelven a pedir en la próxima carga
    const recetasValidas = [...cacheRecetas].filter(([, receta]) => receta?.idioma === "es").slice(-MAXIMO_GUARDADAS);
    try {
        localStorage.setItem(CLAVE_STORAGE, JSON.stringify(recetasValidas));
    } catch {
        // localStorage lleno o no disponible: el cache sigue funcionando en memoria
    }
}

export function tieneReceta(id) {
    return cacheRecetas.has(String(id));
}

export function leerReceta(id) {
    return cacheRecetas.get(String(id));
}

// "lista", "noExiste" (Spoonacular no la tiene), "fallo" (red o servidor) o "cargando"
export function estadoReceta(id) {
    if (tieneReceta(id)) return leerReceta(id) == null ? "noExiste" : "lista";
    return fallidas.has(String(id)) ? "fallo" : "cargando";
}

export function obtenerRecetaCacheada(id) {
    const clave = String(id);
    if (cacheRecetas.has(clave)) return Promise.resolve(cacheRecetas.get(clave));

    if (!pedidosEnCurso.has(clave)) {
        // Si el pedido falla no se guarda en el cache, así el próximo intento vuelve a pedirla
        const pedido = obtenerDetalleReceta(clave)
            .then(receta => {
                cacheRecetas.set(clave, receta);
                fallidas.delete(clave);
                if (receta != null) guardar();
                return receta;
            }, error => {
                fallidas.add(clave);
                throw error;
            })
            .finally(() => pedidosEnCurso.delete(clave));
        pedidosEnCurso.set(clave, pedido);
    }
    return pedidosEnCurso.get(clave);
}
