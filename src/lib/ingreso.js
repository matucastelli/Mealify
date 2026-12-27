// Validaciones y mensajes del ingreso (funciones puras, sin React ni Supabase).

// Tienen que coincidir con lo configurado en el panel de Supabase (ingreso por email)
export const LARGO_CODIGO = 6;
export const LARGO_CONTRASENA = 8;

const MENSAJES = {
    invalid_credentials: "El mail o la contraseña no coinciden.",
    email_not_confirmed: "Falta confirmar tu mail.",
    email_exists: "Ya hay una cuenta con ese mail. Entrá o recuperá tu contraseña.",
    user_already_exists: "Ya hay una cuenta con ese mail. Entrá o recuperá tu contraseña.",
    email_address_invalid: "Revisá que el mail esté bien escrito.",
    weak_password: `La contraseña es muy fácil. Usá al menos ${LARGO_CONTRASENA} caracteres.`,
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
    if (contrasena.length < LARGO_CONTRASENA) return `Usá al menos ${LARGO_CONTRASENA} caracteres.`;
}

export function validarCodigo(codigo) {
    if (codigo.length < LARGO_CODIGO) return `Escribí los ${LARGO_CODIGO} números del código.`;
}

// Deja solo los números, así se puede pegar "481 723"
export function limpiarCodigo(texto) {
    return texto.replace(/\D/g, "").slice(0, LARGO_CODIGO);
}
