// Las cuentas se prenden con VITE_CUENTAS=si. Apagadas, la app funciona solo con lo del dispositivo
export const cuentasPrendidas = import.meta.env.VITE_CUENTAS === "si";

// Dónde guarda la librería la sesión en localStorage
export const CLAVE_SESION = "sesionCuenta";

let pedido = null;
let alCambiarSesion = null;

// Quién se entera de cada cambio de la sesión, desde que se crea el cliente
export function escucharSesion(funcion) {
    alCambiarSesion = funcion;
}

// El cliente, que es uno solo. La librería se baja la primera vez que hace falta: sin una sesión guardada, al
// abrir el ingreso
export function obtenerSupabase() {
    pedido ??= import("./clienteSupabase.js").then(({ crearCliente }) => {
        const cliente = crearCliente();
        // Avisa al arrancar (también al volver de Google), al entrar, al salir y al renovarse
        cliente.auth.onAuthStateChange((_evento, sesion) => alCambiarSesion?.(sesion));
        return cliente;
    }).catch(causa => {
        pedido = null;
        throw Object.assign(new Error("No pudimos conectarnos. Revisá tu conexión y probá de nuevo.", { cause: causa }), { sinConexion: true });
    });
    return pedido;
}
