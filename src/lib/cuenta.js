import { local } from "./almacen.js";
import { CLAVE_SESION, obtenerSupabase } from "./supabase.js";
import { irAGoogle, vuelta } from "./google.js";
import { mensajeDeError } from "./ingreso.js";

// Supabase devuelve los errores en lugar de lanzarlos: acá se lanzan, con el mensaje en español
// y el código original en `codigo`
async function pedir(consultar) {
    const { auth } = await obtenerSupabase();
    const { data, error } = await consultar(auth);
    if (error) throw Object.assign(new Error(mensajeDeError(error)), { codigo: error.code });
    return data;
}

export function entrar(email, contrasena) {
    return pedir(auth => auth.signInWithPassword({ email, password: contrasena }));
}

// Lleva a la página de Google. Al volver sigue `terminarIngresoGoogle`
export async function entrarConGoogle() {
    try {
        await irAGoogle();
    } catch (causa) {
        throw new Error("No pudimos abrir la página de Google. Probá de nuevo.", { cause: causa });
    }
}

let ingresoGoogle = null;

// Arma la sesión con lo que trajo Google. El comprobante sirve una sola vez: si se llama de nuevo, es el mismo pedido
export function terminarIngresoGoogle() {
    ingresoGoogle ??= vuelta?.token == null
        ? Promise.reject(new Error("Google no confirmó el ingreso"))
        : pedir(auth => auth.signInWithIdToken({ provider: "google", token: vuelta.token, nonce: vuelta.secreto }));
    return ingresoGoogle;
}

// Si el mail ya tiene cuenta, Supabase responde igual pero no manda nada (no revela qué mails existen)
export function crearCuenta(email, contrasena) {
    return pedir(auth => auth.signUp({ email, password: contrasena }));
}

export function reenviarCodigoCuenta(email) {
    return pedir(auth => auth.resend({ type: "signup", email }));
}

export function confirmarCuenta(email, codigo) {
    return pedir(auth => auth.verifyOtp({ type: "email", email, token: codigo }));
}

export function pedirCodigoContrasena(email) {
    return pedir(auth => auth.resetPasswordForEmail(email));
}

// Deja la sesión iniciada: recién ahí se puede guardar la contraseña nueva
export function confirmarCodigoContrasena(email, codigo) {
    return pedir(auth => auth.verifyOtp({ type: "recovery", email, token: codigo }));
}

// Supabase no comprueba la contraseña actual al cambiarla: se comprueba volviendo a entrar
export async function comprobarContrasena(email, contrasena) {
    try {
        await entrar(email, contrasena);
        return true;
    } catch (error) {
        if (error.codigo === "invalid_credentials") return false;
        throw error;
    }
}

export function cambiarContrasena(contrasena) {
    return pedir(auth => auth.updateUser({ password: contrasena }));
}

// Borra la cuenta y todos sus datos (api/cuenta.js), y después la sesión de este dispositivo
export async function borrarCuenta() {
    const { session } = await pedir(auth => auth.getSession());
    const respuesta = await fetch("/api/cuenta", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session?.access_token}` },
        signal: AbortSignal.timeout(20000),
    }).catch(() => null);
    if (respuesta?.status === 401) throw new Error("Tu sesión venció. Cerrá sesión, volvé a entrar y probá otra vez.");
    if (!respuesta?.ok) throw new Error("No pudimos borrar tu cuenta. Probá de nuevo.");

    try {
        await cerrarSesion();
    } catch {
        // La cuenta ya no existe: la sesión se saca a mano y la app arranca de nuevo sin ella
        local.borrar(CLAVE_SESION);
        window.location.reload();
    }
}

// "local": cierra solo en este dispositivo, no en los demás
export async function cerrarSesion() {
    try {
        await pedir(auth => auth.signOut({ scope: "local" }));
    } catch (error) {
        // Sin conexión falla el pedido, pero la librería ya la sacó de este dispositivo
        if (local.leer(CLAVE_SESION) != null) throw error;
    }
}
