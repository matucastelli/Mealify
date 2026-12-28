// Validaciones y mensajes del ingreso (funciones puras, sin React ni Supabase).
import { enumerar } from "./textos.js";

export const AVISO_CUENTA_CREADA = "Listo: tu cuenta está creada";

// Tienen que coincidir con lo configurado en el panel de Supabase (ingreso por email)
export const LARGO_CODIGO = 6;
export const LARGO_CONTRASENA = 8;

// Lo que tiene que tener una contraseña nueva. Solo cuentan las letras sin tilde y los símbolos
// que acepta Supabase: con otros, la app diría que está bien y Supabase la rechazaría.
// Cada regla devuelve lo que le falta, o una lista vacía
const REGLAS_CONTRASENA = [
    contrasena => [...(/[a-z]/.test(contrasena) ? [] : ["minúscula"]), ...(/[A-Z]/.test(contrasena) ? [] : ["mayúscula"])],
    contrasena => /[0-9]/.test(contrasena) ? [] : ["número"],
    contrasena => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(contrasena) ? [] : ["símbolo"],
    contrasena => {
        const faltan = LARGO_CONTRASENA - contrasena.length;
        return faltan > 0 ? [`${faltan} ${faltan === 1 ? "carácter" : "caracteres"}`] : [];
    },
];

export const CANTIDAD_REGLAS = REGLAS_CONTRASENA.length;

// Cuántas reglas cumple y todo lo que le falta: "número, símbolo y 2 caracteres", o null si nada
export function revisarContrasena(contrasena) {
    const pendientes = REGLAS_CONTRASENA.map(regla => regla(contrasena)).filter(faltas => faltas.length > 0);
    const faltas = pendientes.flat();
    // Quien ya puso uno que no se acepta (como ¿) necesita un ejemplo
    const soloSimbolo = faltas.length === 1 && faltas[0] === "símbolo";
    return {
        cumplidas: CANTIDAD_REGLAS - pendientes.length,
        falta: faltas.length === 0 ? null : soloSimbolo ? "símbolo, como ! o #" : enumerar(faltas),
    };
}

const MENSAJES = {
    invalid_credentials: "El mail o la contraseña no coinciden.",
    email_not_confirmed: "Falta confirmar tu mail.",
    email_exists: "Ya hay una cuenta con ese mail. Entrá o recuperá tu contraseña.",
    user_already_exists: "Ya hay una cuenta con ese mail. Entrá o recuperá tu contraseña.",
    email_address_invalid: "Revisá que el mail esté bien escrito.",
    weak_password: "Esa contraseña es muy fácil de adivinar. Elegí otra.",
    same_password: "Esa ya es tu contraseña. Elegí una distinta.",
    // Supabase usa el mismo código para un código vencido y para uno mal escrito
    otp_expired: "El código no es correcto o ya venció. Revisalo o pedí otro.",
    over_email_send_rate_limit: "Ya te mandamos un mail hace poco. Esperá un minuto y probá de nuevo.",
    over_request_rate_limit: "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo.",
    reauthentication_needed: "Por seguridad, cerrá sesión, volvé a entrar y cambiala.",
};

export function mensajeDeError(error) {
    if (error?.name === "AuthRetryableFetchError") return "No pudimos conectarnos. Revisá tu conexión y probá de nuevo.";
    return MENSAJES[error?.code] ?? "Algo salió mal. Probá de nuevo en un rato.";
}

// Cada validación devuelve el mensaje de error, o undefined si está bien.
// La del mail es básica: que sea real lo confirma el código
export function validarEmail(email) {
    if (email.trim() === "") return "Escribí tu mail.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Revisá que el mail esté bien escrito.";
}

export function validarContrasena(contrasena) {
    if (contrasena === "") return "Escribí tu contraseña.";
}

export function validarContrasenaNueva(contrasena) {
    if (contrasena === "") return "Elegí una contraseña.";
    const { falta } = revisarContrasena(contrasena);
    if (falta) return `Falta: ${falta}.`;
}

export function validarRepetida(contrasena, repetida) {
    if (repetida === "") return "Escribí la contraseña otra vez.";
    if (repetida !== contrasena) return "Las contraseñas no coinciden.";
}

// Los errores de los dos campos con los que se elige una contraseña. Recién se comparan si la primera está bien
export function validarNuevaYRepetida(contrasena, repetida) {
    const error = validarContrasenaNueva(contrasena);
    return { contrasena: error, repetida: error ? undefined : validarRepetida(contrasena, repetida) };
}

export function validarCodigo(codigo) {
    if (codigo.length < LARGO_CODIGO) return `Escribí los ${LARGO_CODIGO} números del código.`;
}

// Deja solo los números, así se puede pegar "481 723"
export function limpiarCodigo(texto) {
    return texto.replace(/\D/g, "").slice(0, LARGO_CODIGO);
}
