import { lugarDesdeHash, recetaDesdeHash } from "./ruta.js";

// Los errores de la app se anotan en el servidor, para el resumen por mail: qué falló, en qué sección y cuándo.
// Nunca de quién fue ni qué estaba escribiendo
const MAXIMO_POR_VISITA = 5;

// Una conexión cortada no es un error nuestro. Cada navegador lo dice distinto
const DE_CONEXION = /failed to fetch|load failed|networkerror|dynamically imported module|importing a module script/i;

// Dónde se rompió: el primer archivo nuestro que nombra el error ("assets/index-abc.js:1:234")
function archivoNuestro(error) {
    const [, resto] = String(error?.stack ?? "").split(`${window.location.origin}/assets/`);
    return resto == null ? null : `assets/${resto.match(/^[^\s)]*/)[0]}`;
}

export function describirError(error) {
    const mensaje = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    const donde = archivoNuestro(error);
    return donde == null ? mensaje : `${mensaje} (${donde})`;
}

const seccionActual = (hash) => lugarDesdeHash(hash)?.seccion ?? (recetaDesdeHash(hash) == null ? "portada" : "receta");

const avisados = new Set();

export function avisarError(error) {
    if (!import.meta.env.PROD || !navigator.onLine) return;
    if (error?.sinConexion || error?.name === "AbortError" || DE_CONEXION.test(error?.message)) return;
    const mensaje = describirError(error);
    if (avisados.has(mensaje) || avisados.size >= MAXIMO_POR_VISITA) return;
    avisados.add(mensaje);
    // keepalive: que llegue aunque se cierre la página. Si no llega, no se hace nada
    fetch("/api/error", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lugar: seccionActual(window.location.hash), mensaje }),
    }).catch(() => {});
}

// Lo que se rompe sin que nadie lo atienda. Las extensiones del navegador también fallan acá: solo va lo que pasó
// en un archivo nuestro
export function escucharErrores() {
    const siEsNuestro = (error) => { if (archivoNuestro(error) != null) avisarError(error); };
    window.addEventListener("error", evento => siEsNuestro(evento.error));
    window.addEventListener("unhandledrejection", evento => siEsNuestro(evento.reason));
}
