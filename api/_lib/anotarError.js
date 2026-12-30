import { crearClienteAdmin } from "./supabase.js";

const LARGO_MENSAJE = 400;
const LARGO_LUGAR = 60;
const ESPERA_MAXIMA_MS = 2000;

// Los errores se guardan sin nada que diga de quién son ni lo que escribió: el navegador y la base ponen entre
// comillas dobles el texto que no entendieron. Los nombres de tablas y columnas sí hacen falta
export function limpiarMensaje(texto) {
    return String(texto)
        .replace(/[\s\p{Cc}]+/gu, " ")
        .replace(/((?:relation|constraint|column|table|function) )?"[^"]*"?/g, (todo, esNombre) => esNombre ? todo : "\"…\"")
        .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+/g, "<mail>")
        .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
        .replace(/[?#][^\s)]*/g, "")
        .replace(/[\w.-]{40,}/g, "<largo>")
        // Va adentro de un bloque de texto en el resumen: que no lo pueda cerrar
        .replace(/[`~]/g, "'")
        .trim();
}

// Suma un error al resumen que llega por mail (ver supabase/README.md). Nunca lanza un error: si no se pudo
// anotar, queda en los registros de Vercel. Solo en lo publicado, y el link de prueba va marcado
export async function anotarError({ origen, lugar, mensaje }) {
    const entorno = process.env.VERCEL_ENV;
    if ((entorno !== "production" && entorno !== "preview") || !process.env.SUPABASE_CLAVE_SECRETA) return;
    try {
        const { error } = await crearClienteAdmin().rpc("anotar_error", {
            origen_nuevo: origen,
            lugar_nuevo: `${lugar}${entorno === "preview" ? " (link de prueba)" : ""}`.slice(0, LARGO_LUGAR),
            mensaje_nuevo: limpiarMensaje(mensaje).slice(0, LARGO_MENSAJE).trim() || "Sin detalle",
        }).abortSignal(AbortSignal.timeout(ESPERA_MAXIMA_MS));
        if (error) throw error;
    } catch (error) {
        console.error("No se pudo anotar el error:", error?.message);
    }
}
