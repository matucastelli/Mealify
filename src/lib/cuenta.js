import { supabase } from "./supabase.js";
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

export function cambiarContrasena(contrasena) {
    return pedir(supabase.auth.updateUser({ password: contrasena }));
}

// "local": cierra solo en este dispositivo, no en los demás
export function cerrarSesion() {
    return pedir(supabase.auth.signOut({ scope: "local" }));
}
