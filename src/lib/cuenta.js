import { local } from "./almacen.js";
import { CLAVE_SESION, supabase } from "./supabase.js";
import { mensajeDeError } from "./ingreso.js";

// Parámetro con el que se vuelve de Google: la app se abre sin pasar por la portada
export const PARAMETRO_VUELTA = "ingreso";

// Supabase devuelve los errores en lugar de lanzarlos: acá se lanzan, con el mensaje en español
// y el código original en `codigo`
async function pedir(consulta) {
    const { data, error } = await consulta;
    if (error) throw Object.assign(new Error(mensajeDeError(error)), { codigo: error.code });
    return data;
}

export function entrar(email, contrasena) {
    return pedir(supabase.auth.signInWithPassword({ email, password: contrasena }));
}

// Lleva a la página de Google; al volver, la librería arma la sesión sola
export function entrarConGoogle() {
    return pedir(supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/?${PARAMETRO_VUELTA}=google` },
    }));
}

// Si el mail ya tiene cuenta, Supabase responde igual pero no manda nada (no revela qué mails existen)
export function crearCuenta(email, contrasena) {
    return pedir(supabase.auth.signUp({ email, password: contrasena }));
}

export function reenviarCodigoCuenta(email) {
    return pedir(supabase.auth.resend({ type: "signup", email }));
}

export function confirmarCuenta(email, codigo) {
    return pedir(supabase.auth.verifyOtp({ type: "email", email, token: codigo }));
}

export function pedirCodigoContrasena(email) {
    return pedir(supabase.auth.resetPasswordForEmail(email));
}

// Deja la sesión iniciada: recién ahí se puede guardar la contraseña nueva
export function confirmarCodigoContrasena(email, codigo) {
    return pedir(supabase.auth.verifyOtp({ type: "recovery", email, token: codigo }));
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
    return pedir(supabase.auth.updateUser({ password: contrasena }));
}

// Borra la cuenta y todos sus datos (api/cuenta.js), y después la sesión de este dispositivo
export async function borrarCuenta() {
    const { session } = await pedir(supabase.auth.getSession());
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
        await pedir(supabase.auth.signOut({ scope: "local" }));
    } catch (error) {
        // Sin conexión falla el pedido, pero la librería ya la sacó de este dispositivo
        if (local.leer(CLAVE_SESION) != null) throw error;
    }
}
