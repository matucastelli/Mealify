// localStorage y sessionStorage pueden estar bloqueados por el navegador, llenos o con datos dañados. Acá
// ninguna función lanza un error: lo que no se puede guardar queda en memoria hasta cerrar la página.

let avisarFalla = () => {};
let seAviso = false;
let hayDanados = false;

// Se llama una sola vez, la primera que no se puede guardar algo que cargó quien usa la app
export function alNoPoderGuardar(funcion) {
    avisarFalla = funcion;
}

// Algo estaba dañado y se leyó como vacío. Con cuenta, ese vacío no se puede mandar (ver sincronizar.js)
export const estaDanada = () => hayDanados;
export function olvidarDanados() {
    hayDanados = false;
}

// Las recetas guardadas se pueden volver a pedir: dejan su lugar a lo que cargó quien usa la app
const CLAVE_PRESCINDIBLE = "cacheRecetasEs3";
const PREFIJO_DANADO = "danado:";

function crearAlmacen(obtener) {
    // Lo que no se pudo guardar: clave → texto, o null si no se pudo borrar
    const enMemoria = new Map();

    function leer(clave) {
        if (enMemoria.has(clave)) return enMemoria.get(clave);
        try {
            return obtener().getItem(clave);
        } catch {
            return null;
        }
    }

    function intentar(accion) {
        try {
            accion(obtener());
            return true;
        } catch {
            return false;
        }
    }

    // `callado`: no hace falta avisar si no se puede (se puede volver a pedir, o es solo una comodidad)
    function escribir(clave, texto, { callado = false } = {}) {
        const guardar = (almacen) => almacen.setItem(clave, texto);
        const seGuardo = intentar(guardar)
            || (!callado && intentar(almacen => almacen.removeItem(CLAVE_PRESCINDIBLE)) && intentar(guardar));
        if (seGuardo) {
            enMemoria.delete(clave);
            return;
        }
        enMemoria.set(clave, texto);
        if (callado || seAviso) return;
        seAviso = true;
        // Después de lo que se esté haciendo: si no, su propio aviso lo taparía
        setTimeout(() => avisarFalla());
    }

    function borrar(clave) {
        if (intentar(almacen => almacen.removeItem(clave))) enMemoria.delete(clave);
        else enMemoria.set(clave, null);
    }

    // Lo dañado no se pierde: queda aparte, y la próxima lectura ya no lo encuentra
    function apartar(clave, texto) {
        hayDanados = true;
        escribir(PREFIJO_DANADO + clave, texto, { callado: true });
        borrar(clave);
    }

    // `limpiar` recibe lo guardado y devuelve lo que sirve, o undefined si no sirve nada. `callado`: lo dañado se
    // descarta, porque se puede volver a pedir
    function leerDatos(clave, vacio, limpiar, { callado = false } = {}) {
        const texto = leer(clave);
        if (texto == null) return vacio;
        let datos;
        try {
            datos = limpiar(JSON.parse(texto));
        } catch {
            // No se pudo leer: datos queda undefined
        }
        if (datos !== undefined) return datos;
        if (callado) borrar(clave);
        else apartar(clave, texto);
        return vacio;
    }

    // También lo que se haya apartado: son datos personales
    function borrarConDanado(clave) {
        borrar(clave);
        borrar(PREFIJO_DANADO + clave);
    }

    return { leer, escribir, borrar, borrarConDanado, leerDatos };
}

export const local = crearAlmacen(() => localStorage);
export const deSesion = crearAlmacen(() => sessionStorage);
