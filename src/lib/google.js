// Ingreso con Google sin pasar por la dirección de Supabase: Google muestra a dónde se vuelve, y así es Mealify.
// Se va a su página, que vuelve a la app con un comprobante (id_token) en el # de la dirección, y con eso Supabase
// arma la sesión (cuenta.js). La dirección de vuelta tiene que estar en el cliente de Google Cloud
import { deSesion } from "./almacen.js";

// Identifica a la app ante Google. No es una clave: va a la vista en la dirección de su página de ingreso
const CLIENTE = "965332942214-e75jndr4sbtvsavh6kp5n9gu406mf3tk.apps.googleusercontent.com";
const CLAVE = "ingresoGoogle";

const enHexadecimal = (bytes) => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
const alAzar = () => enHexadecimal(crypto.getRandomValues(new Uint8Array(32)));

// A Google va el resumen de `secreto`, que queda en el comprobante. El original lo tiene solo esta pestaña, y
// Supabase lo pide: un comprobante robado no sirve
export async function armarPedido(origen) {
    const secreto = alAzar();
    const estado = alAzar();
    const resumen = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secreto));
    const direccion = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    direccion.search = new URLSearchParams({
        client_id: CLIENTE,
        redirect_uri: `${origen}/`,
        response_type: "id_token",
        scope: "openid email profile",
        nonce: enHexadecimal(resumen),
        state: estado,
    });
    return { direccion: direccion.href, guardado: JSON.stringify({ secreto, estado }) };
}

export async function irAGoogle() {
    const { direccion, guardado } = await armarPedido(window.location.origin);
    deSesion.escribir(CLAVE, guardado, { callado: true });
    window.location.assign(direccion);
}

// Con qué se volvió: null si no se vuelve de Google, { token, secreto } o, si se canceló o no es la respuesta a lo
// que pidió esta pestaña, { token: null }
export function leerVuelta(hash, guardado) {
    const datos = new URLSearchParams(hash.replace(/^#/, ""));
    if (!datos.has("state") || !(datos.has("id_token") || datos.has("error"))) return null;
    try {
        const { secreto, estado } = JSON.parse(guardado);
        if (datos.has("id_token") && estado === datos.get("state")) return { token: datos.get("id_token"), secreto };
    } catch {
        // No hay nada guardado, o no sirve
    }
    return { token: null };
}

// Se lee una sola vez, antes de que la app mire la dirección, y se saca de ahí
function tomarVuelta() {
    if (typeof window === "undefined") return null;
    const vuelta = leerVuelta(window.location.hash, deSesion.leer(CLAVE));
    if (vuelta != null) window.history.replaceState(null, "", window.location.pathname);
    deSesion.borrar(CLAVE);
    return vuelta;
}

export const vuelta = tomarVuelta();
