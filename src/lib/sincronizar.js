// Mantiene igual la copia de localStorage y la cuenta. La app cambia siempre la copia; acá se
// compara con lo último que se sabe de la cuenta (`base`) y se manda la diferencia.
// Hace una cosa por vez: así los cambios llegan en orden y nunca se trae a mitad de un guardado.
//   nube:   { traer(usuarioId), guardar(usuarioId, cambio) }
//   copia:  { leer(), escribir(datos), dueno(), cambiarDueno(usuarioId), danada(), leerBase(), anotarBase(base) }
//   alTraer: la copia cambió, hay que volver a leerla. alFallar: la cuenta rechazó un cambio (recibe el error)
//   alCargar(usuarioId): la copia ya es la de la cuenta (una vez por conexión)
//   alEsperar(si): empezó o terminó de esperar la conexión
// Sin conexión (un error con `sinConexion`) los cambios quedan en la copia y se mandan cuando vuelve, aunque se
// haya cerrado la app: mientras falta mandar algo, la base queda anotada al lado de la copia
import { aplicarCambio, diferencias, filasDesdeLocal, localDesdeFilas, repararFilas } from "./datosCuenta.js";

export function crearSincronizador({ nube, copia, alTraer, alFallar, alCargar = () => {}, alEsperar = () => {} }) {
    let conexion = null;

    // Otra pestaña pudo cerrar sesión o entrar con otra cuenta, y la copia es de todas
    function sigueVigente(c) {
        const dueno = copia.dueno();
        return c === conexion && (dueno == null || dueno === c.usuarioId);
    }

    // Una copia vacía por fuera de la app, o con algo dañado que se leyó como vacío, no significa que haya que
    // vaciar la cuenta. Se mira después de leer la copia: al leerla se descubre el daño
    function copiaBorrada(c) {
        return c.cargada && (copia.dueno() == null || copia.danada());
    }

    function anotarBase(c) {
        copia.anotarBase({ usuarioId: c.usuarioId, filas: c.base });
    }

    // Lo que quedó sin mandar la última vez. Si la copia está dañada no se puede saber qué era
    function baseAnotada(usuarioId) {
        const anotada = copia.leerBase();
        if (anotada?.usuarioId !== usuarioId || copia.dueno() !== usuarioId || copia.danada()) return null;
        return repararFilas(anotada.filas);
    }

    function esperar(c, si) {
        if (c.esperando === si) return;
        c.esperando = si;
        alEsperar(si);
    }

    function cambiosPendientes(c) {
        return diferencias(c.base, filasDesdeLocal(copia.leer(), c.base));
    }

    function mostrar(c, filas) {
        const nuevos = localDesdeFilas(filas);
        const actuales = localDesdeFilas(filasDesdeLocal(copia.leer(), c.base));
        // Si no cambió nada no se avisa: volver a dibujar borraría lo que se esté escribiendo
        if (JSON.stringify(nuevos) === JSON.stringify(actuales)) return;
        copia.escribir(nuevos);
        alTraer();
    }

    async function traer(c) {
        c.faltaTraer = false;
        const filas = await nube.traer(c.usuarioId);
        if (!sigueVigente(c)) return;
        // Lo que se cambió mientras tanto se suma a lo que llegó
        const cambios = cambiosPendientes(c);
        const pendientes = copiaBorrada(c) ? [] : cambios;
        mostrar(c, pendientes.reduce(aplicarCambio, filas));
        const primeraVez = !c.cargada;
        c.base = filas;
        c.cargada = true;
        c.hayCambios = pendientes.length > 0;
        copia.cambiarDueno(c.usuarioId);
        // Lo que trajo ya está en la copia: con la base de antes parecería un cambio de este dispositivo
        if (c.hayCambios) anotarBase(c);
        if (primeraVez) alCargar(c.usuarioId);
    }

    async function guardar(c) {
        const cambios = cambiosPendientes(c);
        if (copiaBorrada(c)) throw new Error("La copia local se borró o se dañó");
        c.hayCambios = false;
        for (const cambio of cambios) {
            await nube.guardar(c.usuarioId, cambio);
            if (!sigueVigente(c)) return;
            c.base = aplicarCambio(c.base, cambio);
        }
    }

    // La cuenta lo rechazó: se vuelve a lo último que se sabe de la cuenta y se avisa
    function deshacer(c, error) {
        const cambios = cambiosPendientes(c);
        const borrada = copiaBorrada(c);
        const sinGuardar = borrada ? c.hayCambios : cambios.length > 0;
        c.hayCambios = false;
        if (!sinGuardar) return;
        c.fallas++;
        // Con la copia borrada no se escribe nada: quizás en otra pestaña se cerró la sesión
        if (!borrada) mostrar(c, c.base);
        alFallar(error);
    }

    async function procesar(c) {
        while (sigueVigente(c) && (c.hayCambios || c.faltaTraer)) {
            // Hasta no traer la cuenta una vez, no se sabe con qué comparar
            const guardando = c.cargada && c.hayCambios;
            try {
                await (guardando ? guardar(c) : traer(c));
            } catch (error) {
                if (!sigueVigente(c)) break;
                if (error.sinConexion) {
                    // Quizás llegó una parte: se guarda lo que falte y se mira cómo quedó la cuenta
                    if (guardando) c.hayCambios = true;
                    c.faltaTraer = true;
                    if (c.hayCambios) anotarBase(c);
                    c.trabajando = false;
                    esperar(c, true);
                    return;
                }
                // Si solo falló traer lo último, lo que falte guardar se intenta igual
                if (guardando || !c.cargada) deshacer(c, error);
                // Quizás se guardó una parte: se mira cómo quedó la cuenta
                if (guardando) c.faltaTraer = true;
            }
        }
        c.trabajando = false;
        if (!sigueVigente(c)) return;
        copia.anotarBase(null);
        esperar(c, false);
    }

    function despertar(c) {
        if (c.trabajando) return;
        c.trabajando = true;
        c.tarea = procesar(c);
    }

    // `base`: lo que tiene la cuenta, si ya se sabe. Si no, lo que se sabía la última vez si quedó algo sin mandar, o
    // la copia
    function conectar(usuarioId, base) {
        if (conexion?.usuarioId === usuarioId) return;
        const deLaCopia = filasDesdeLocal(copia.leer());
        const anotada = base == null ? baseAnotada(usuarioId) : null;
        conexion = {
            usuarioId,
            base: base ?? anotada ?? deLaCopia,
            cargada: false,
            hayCambios: anotada != null,
            esperando: false,
            faltaTraer: true,
            trabajando: false,
            tarea: null,
            fallas: 0,
        };
        despertar(conexion);
    }

    function desconectar() {
        if (conexion?.esperando) alEsperar(false);
        conexion = null;
    }

    function conectadaA() {
        return conexion?.usuarioId ?? null;
    }

    // La app cambió la copia
    function cambiar() {
        if (conexion == null) return;
        // Antes de mandarlo: si se cierra la app en el medio, se manda la próxima vez
        if (!conexion.hayCambios && sigueVigente(conexion)) anotarBase(conexion);
        conexion.hayCambios = true;
        despertar(conexion);
    }

    // Pide lo último de la cuenta (después de guardar lo que falte)
    function refrescar() {
        if (conexion == null) return;
        conexion.faltaTraer = true;
        despertar(conexion);
    }

    // Espera a que termine lo que esté en curso. Devuelve false si algo no se pudo guardar
    async function terminar() {
        const c = conexion;
        if (c == null) return true;
        const fallasAntes = c.fallas;
        await c.tarea;
        return c.fallas === fallasAntes && !c.hayCambios;
    }

    // Si hay cambios que esperan la conexión
    function faltaMandar() {
        return conexion?.esperando === true && conexion.hayCambios;
    }

    return { conectar, desconectar, conectadaA, cambiar, refrescar, terminar, faltaMandar };
}
