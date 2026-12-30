import { useEffect, useRef, useState } from "react";
import { cuentasPrendidas, obtenerSupabase } from "../lib/supabase.js";
import { avisarError } from "../lib/avisarError.js";
import { estaDanada, olvidarDanados } from "../lib/almacen.js";
import { crearNube, errorSinConexion } from "../lib/nube.js";
import { crearSincronizador } from "../lib/sincronizar.js";
import { crearMigrador } from "../lib/migracion.js";
import { filasDesdeLocal, tieneDatos } from "../lib/datosCuenta.js";
import { anotarBaseCuenta, borrarDatosLocales, cambiarCuentaLocal, escribirDatosLocales, getBaseCuenta, getCuentaLocal, leerDatosLocales } from "../lib/storage.js";

// Funciones que vuelven a leer la copia de localStorage cuando llega algo de la cuenta
const lectores = new Set();
const releerTodo = () => lectores.forEach(releer => releer());

let mostrarAviso = () => {};
let mostrarPregunta = () => {};
let anotarCarga = () => {};
let anotarEspera = () => {};

// Cada cuánto se vuelve a probar si se cortó: con mala señal el navegador no avisa cuando vuelve
const ESPERA_REINTENTAR_MS = 20000;

// Cada pedido espera a que esté la librería y la sesión renovada: sin ella iría como si no hubiera cuenta, y se
// rechazaría
const conSesion = (accion) => async (...datos) => {
    if (!navigator.onLine) throw errorSinConexion();
    const cliente = await obtenerSupabase();
    const { data } = await cliente.auth.getSession();
    if (data.session == null) throw errorSinConexion();
    return crearNube(cliente)[accion](...datos);
};

const nube = cuentasPrendidas
    ? Object.fromEntries(["traer", "guardar", "importar", "reemplazarPlan"].map(accion => [accion, conSesion(accion)]))
    : null;
const copia = {
    leer: leerDatosLocales,
    escribir: escribirDatosLocales,
    dueno: getCuentaLocal,
    // Se llama cuando la copia ya tiene lo de la cuenta: lo dañado quedó reemplazado
    cambiarDueno: (usuarioId) => { olvidarDanados(); cambiarCuentaLocal(usuarioId); },
    danada: estaDanada,
    leerBase: getBaseCuenta,
    anotarBase: anotarBaseCuenta,
};

// null con las cuentas apagadas: la app queda solo con localStorage
const sincronizador = nube == null ? null : crearSincronizador({
    nube,
    copia,
    alTraer: releerTodo,
    alFallar: error => {
        avisarError(error);
        mostrarAviso({ texto: "No pudimos guardar el cambio. Probá de nuevo." });
    },
    alCargar: usuarioId => anotarCarga(usuarioId),
    alEsperar: si => anotarEspera(si),
});

const migrador = nube == null ? null : crearMigrador({
    nube,
    copia,
    sincronizador,
    alTraer: releerTodo,
    alCambiar: pregunta => mostrarPregunta(pregunta),
    alSubir: () => mostrarAviso({ texto: "Pasamos tus datos a tu cuenta" }),
    alFallar: error => {
        avisarError(error);
        mostrarAviso({
            texto: "No pudimos pasar tus datos a tu cuenta. Siguen en este dispositivo.",
            accion: { texto: "Reintentar", onClick: () => migrador.reintentar() },
        });
    },
});

// Los hooks de datos la llaman después de cada cambio. Sin cuenta no hace nada
export function guardarEnCuenta() {
    sincronizador?.cambiar();
}

// Devuelve false si quedó algo sin guardar
export async function terminarDeGuardar() {
    return await sincronizador?.terminar() ?? true;
}

// Si hay cambios que esperan la conexión: al cerrar sesión se perderían
export function haySinSubir() {
    return sincronizador?.faltaMandar() ?? false;
}

// `releer` se anota una sola vez: si se sacara y se volviera a anotar en cada dibujo, al cerrar
// sesión no habría ninguna anotada y se seguirían viendo los datos de la cuenta anterior
export function useDatosTraidos(releer) {
    const ultima = useRef(releer);

    useEffect(() => {
        ultima.current = releer;
    });

    useEffect(() => {
        const leer = () => ultima.current();
        lectores.add(leer);
        return () => { lectores.delete(leer); };
    }, []);
}

function elegirConexion(estado, usuarioId) {
    const dueno = getCuentaLocal();
    if (estado === "cargando") {
        // Sin internet no se puede confirmar la sesión, pero la copia ya es de una cuenta
        if (dueno != null) sincronizador.conectar(dueno);
        return;
    }

    const cuenta = estado === "conCuenta" ? usuarioId : null;
    const conectada = sincronizador.conectadaA();
    if (conectada !== cuenta) {
        sincronizador.desconectar();
        anotarCarga(null);
    }
    if (cuenta == null) migrador.cancelar();

    // Al salir o entrar con otra cuenta no queda la copia de la anterior: la compu puede ser
    // compartida. Al salir se respeta la de una cuenta que otra pestaña ya haya abierto
    const esDeOtraPestana = cuenta == null && conectada != null && dueno !== conectada;
    if (dueno != null && dueno !== cuenta && !esDeOtraPestana) borrarDatosLocales();
    if (dueno !== cuenta || conectada !== cuenta) releerTodo();
    if (cuenta == null) return;

    // Datos de antes de tener cuenta: primero se resuelve qué hacer con ellos
    if (getCuentaLocal() == null && tieneDatos(filasDesdeLocal(leerDatosLocales()))) migrador.empezar(cuenta);
    else sincronizador.conectar(cuenta);
}

// Conecta la copia local con la cuenta y la actualiza al volver a la app. `migracion` es lo que
// hay que preguntar al entrar con datos en el dispositivo y en la cuenta, o null. `cargada` dice
// si ya llegó lo de la cuenta: antes, que falte algo no significa que la cuenta no lo tenga. `esperando`: no se
// pudo hablar con la cuenta y se vuelve a probar
export function useSincronizacion({ estado, usuario }, onAviso) {
    const usuarioId = usuario?.id;
    const [migracion, setMigracion] = useState(null);
    const [cuentaCargada, setCuentaCargada] = useState(null);
    const [esperando, setEsperando] = useState(false);

    useEffect(() => {
        mostrarAviso = onAviso;
        mostrarPregunta = setMigracion;
        anotarCarga = setCuentaCargada;
        anotarEspera = setEsperando;
    });

    useEffect(() => {
        if (sincronizador != null) elegirConexion(estado, usuarioId);
    }, [estado, usuarioId]);

    // Otra pestaña cambió la copia, que es la misma para todas
    useEffect(() => {
        function alCambiarOtraPestana() {
            migrador?.revisar();
            releerTodo();
        }
        window.addEventListener("storage", alCambiarOtraPestana);
        return () => window.removeEventListener("storage", alCambiarOtraPestana);
    }, []);

    useEffect(() => {
        if (sincronizador == null) return;
        function alVolver() {
            if (document.visibilityState !== "visible") return;
            sincronizador.refrescar();
            migrador.reintentar();
        }
        document.addEventListener("visibilitychange", alVolver);
        window.addEventListener("online", alVolver);
        return () => {
            document.removeEventListener("visibilitychange", alVolver);
            window.removeEventListener("online", alVolver);
        };
    }, []);

    useEffect(() => {
        if (!esperando) return;
        const temporizador = setInterval(() => sincronizador.refrescar(), ESPERA_REINTENTAR_MS);
        return () => clearInterval(temporizador);
    }, [esperando]);

    const cargada = usuarioId != null && cuentaCargada === usuarioId;
    return { migracion, cargada, esperando, elegirPlan: plan => migrador.elegir(plan) };
}
