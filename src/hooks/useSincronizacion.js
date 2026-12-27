import { useEffect, useRef } from "react";
import { supabase } from "../lib/supabase.js";
import { crearNube } from "../lib/nube.js";
import { crearSincronizador } from "../lib/sincronizar.js";
import { filasDesdeLocal, tieneDatos } from "../lib/datosCuenta.js";
import { borrarDatosLocales, cambiarCuentaLocal, escribirDatosLocales, getCuentaLocal, leerDatosLocales } from "../lib/storage.js";

// Funciones que vuelven a leer la copia de localStorage cuando llega algo de la cuenta
const lectores = new Set();
const releerTodo = () => lectores.forEach(releer => releer());

let avisarFalla = () => {};

// null con las cuentas apagadas: la app queda solo con localStorage
const sincronizador = supabase == null ? null : crearSincronizador({
    nube: crearNube(supabase),
    copia: { leer: leerDatosLocales, escribir: escribirDatosLocales, dueno: getCuentaLocal, cambiarDueno: cambiarCuentaLocal },
    alTraer: releerTodo,
    alFallar: () => avisarFalla(),
});

// Los hooks de datos la llaman después de cada cambio. Sin cuenta no hace nada
export function guardarEnCuenta() {
    sincronizador?.cambiar();
}

// Devuelve false si quedó algo sin guardar
export async function terminarDeGuardar() {
    return await sincronizador?.terminar() ?? true;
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
    if (conectada !== cuenta) sincronizador.desconectar();

    // Al salir o entrar con otra cuenta no queda la copia de la anterior: la compu puede ser
    // compartida. Al salir se respeta la de una cuenta que otra pestaña ya haya abierto
    const esDeOtraPestana = cuenta == null && conectada != null && dueno !== conectada;
    if (dueno != null && dueno !== cuenta && !esDeOtraPestana) borrarDatosLocales();
    if (dueno !== cuenta || conectada !== cuenta) releerTodo();
    if (cuenta == null) return;

    // Datos de antes de tener cuenta: ni se suben ni se borran hasta que exista la migración (3.4)
    if (getCuentaLocal() == null && tieneDatos(filasDesdeLocal(leerDatosLocales()))) return;
    sincronizador.conectar(cuenta);
}

// Conecta la copia local con la cuenta y la actualiza al volver a la app
export function useSincronizacion({ estado, usuario }, onFalla) {
    const usuarioId = usuario?.id;

    useEffect(() => {
        avisarFalla = onFalla;
    });

    useEffect(() => {
        if (sincronizador != null) elegirConexion(estado, usuarioId);
    }, [estado, usuarioId]);

    useEffect(() => {
        if (sincronizador == null) return;
        function alVolver() {
            if (document.visibilityState === "visible") sincronizador.refrescar();
        }
        document.addEventListener("visibilitychange", alVolver);
        window.addEventListener("online", alVolver);
        // Otra pestaña cambió la copia, que es la misma para todas
        window.addEventListener("storage", releerTodo);
        return () => {
            document.removeEventListener("visibilitychange", alVolver);
            window.removeEventListener("online", alVolver);
            window.removeEventListener("storage", releerTodo);
        };
    }, []);
}
