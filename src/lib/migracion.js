// Al entrar en un dispositivo que ya tenía datos de antes de la cuenta: se suben, se pregunta
// con qué plan seguir, o se cargan los de la cuenta. Nada del dispositivo se reemplaza hasta
// que la cuenta confirmó el guardado.
import { DIAS } from "./constantes.js";
import { diferencias, filasDesdeLocal, localDesdeFilas, tieneDatos } from "./datosCuenta.js";

// "lunes a jueves", "lunes y martes" o "lunes, miércoles y viernes"
function describirDias(plan) {
    const indices = DIAS.flatMap((dia, i) => plan.some(fila => fila.dia === dia.valor) ? [i] : []);
    const nombres = indices.map(i => DIAS[i].nombre.toLowerCase());
    if (nombres.length <= 1) return enumerar(nombres);
    const seguidos = indices.at(-1) - indices[0] === indices.length - 1;
    if (seguidos && nombres.length > 2) return `${nombres[0]} a ${nombres.at(-1)}`;
    return enumerar(nombres);
}

const describirPlan = (plan) => ({ recetas: plan.length, dias: describirDias(plan) });
const mismoPlan = (a, b) => JSON.stringify(localDesdeFilas(a).plan) === JSON.stringify(localDesdeFilas(b).plan);

// Lo que está solo en el dispositivo y se pierde al quedarse con la cuenta
function contarPerdidas(dispositivo, cuenta) {
    const cambios = diferencias(cuenta, dispositivo).filter(cambio => cambio.accion === "poner");
    const filasDe = (tabla) => cambios.find(cambio => cambio.tabla === tabla)?.filas ?? [];
    const enLaCuenta = new Set(cuenta.favoritos.map(fila => fila.receta_id));
    const [perfil] = filasDe("perfiles");
    return {
        favoritos: filasDe("favoritos").filter(fila => !enLaCuenta.has(fila.receta_id)).length,
        pesos: filasDe("pesos").length,
        perfil: dispositivo.perfiles[0].sexo != null
            && ["sexo", "edad", "altura", "actividad", "meta", "reparto"].some(campo => perfil != null && campo in perfil),
        compras: filasDe("compras").length,
    };
}

// { accion: "subir" } | { accion: "cargar" } | { accion: "preguntar", planes, marcado, perdidas }.
// `planes` es null cuando no hay nada que elegir: la ventana solo informa qué se borra
export function decidirMigracion(dispositivo, cuenta) {
    if (!tieneDatos(dispositivo)) return { accion: "cargar" };
    if (!tieneDatos(cuenta)) return { accion: "subir" };

    const seElige = dispositivo.plan.length > 0 && !mismoPlan(dispositivo, cuenta);
    const perdidas = contarPerdidas(dispositivo, cuenta);
    if (!seElige && Object.values(perdidas).every(cantidad => !cantidad)) return { accion: "cargar" };
    return {
        accion: "preguntar",
        planes: seElige ? { cuenta: describirPlan(cuenta.plan), dispositivo: describirPlan(dispositivo.plan) } : null,
        marcado: seElige && cuenta.plan.length === 0 ? "dispositivo" : "cuenta",
        perdidas,
    };
}

function contar(cantidad, singular, plural) {
    return cantidad > 0 ? [`${cantidad} ${cantidad === 1 ? singular : plural}`] : [];
}

// "a, b y c"
function enumerar(partes) {
    return partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}

// "Tenés 5 favoritos y un plan guardados acá. Entrá y los pasamos a tu cuenta.", o "" si no hay nada
export function describirGuardado({ favoritos, plan, pesos, perfil }) {
    const conPlan = Object.values(plan).some(franjas => Object.values(franjas).some(ids => ids.length > 0));
    const partes = [
        ...contar(favoritos.length, "favorito", "favoritos"),
        ...(conPlan ? ["un plan"] : []),
        ...contar(pesos.length, "peso", "pesos"),
        ...(perfil != null ? ["tu perfil"] : []),
    ];
    if (partes.length === 0) return "";
    const unoSolo = partes.length === 1 && favoritos.length <= 1 && pesos.length <= 1;
    return `Tenés ${enumerar(partes)} ${unoSolo ? "guardado" : "guardados"} acá. Entrá y ${unoSolo ? "lo" : "los"} pasamos a tu cuenta.`;
}

// "5 favoritos, 3 pesos y tu perfil", o "" si no se pierde nada.
// Las compras viajan con el plan: con el del dispositivo no se pierden
export function describirPerdidas({ favoritos, pesos, perfil, compras }, planElegido) {
    const partes = [
        ...contar(favoritos, "favorito", "favoritos"),
        ...contar(pesos, "peso", "pesos"),
        ...(perfil ? ["tu perfil"] : []),
        ...(planElegido === "dispositivo" ? [] : contar(compras, "compra tildada u oculta", "compras tildadas u ocultas")),
    ];
    return enumerar(partes);
}

//   nube:          { traer, importar, reemplazarPlan }
//   copia:         la misma que usa el sincronizador
//   sincronizador: toma la posta cuando la copia ya es de la cuenta
//   alCambiar(pregunta): pregunta es lo que muestra la ventana, o null para cerrarla
//   alSubir: se subieron los datos. alFallar: no se pudo consultar o subir
export function crearMigrador({ nube, copia, sincronizador, alTraer, alCambiar, alSubir, alFallar }) {
    let enCurso = null;

    function terminar(m, filas) {
        copia.cambiarDueno(m.usuarioId);
        enCurso = null;
        alCambiar(null);
        // `filas` es lo que tiene la cuenta: lo que se haya tocado mientras tanto se manda ahora
        sincronizador.conectar(m.usuarioId, filas);
    }

    function reemplazarCopia(m, filas) {
        copia.escribir(localDesdeFilas(filas));
        terminar(m, filas);
        alTraer();
    }

    // Otra pestaña pudo resolverlo, o pudo cerrarse la sesión
    function sigueVigente(m) {
        if (m !== enCurso) return false;
        if (copia.dueno() == null) return true;
        cancelar();
        if (copia.dueno() === m.usuarioId) {
            sincronizador.conectar(m.usuarioId);
            alTraer();
        }
        return false;
    }

    async function resolver(m) {
        m.fallo = false;
        try {
            const cuenta = await nube.traer(m.usuarioId);
            if (!sigueVigente(m)) return;
            const dispositivo = filasDesdeLocal(copia.leer());
            const decision = decidirMigracion(dispositivo, cuenta);
            if (decision.accion === "cargar") {
                reemplazarCopia(m, cuenta);
            } else if (decision.accion === "preguntar") {
                m.cuenta = cuenta;
                alCambiar(decision);
            } else {
                await nube.importar(dispositivo);
                if (!sigueVigente(m)) return;
                terminar(m, dispositivo);
                alSubir();
            }
        } catch (error) {
            if (!sigueVigente(m)) return;
            // Otro dispositivo cargó la cuenta justo ahora: se vuelve a mirar qué tiene
            if (error.message === "cuenta_con_datos" && !m.repetido) {
                m.repetido = true;
                return resolver(m);
            }
            m.fallo = true;
            alFallar();
        }
    }

    async function empezar(usuarioId) {
        if (enCurso?.usuarioId === usuarioId) return;
        enCurso = { usuarioId, cuenta: null, fallo: false, repetido: false };
        await resolver(enCurso);
    }

    // Solo si había fallado
    async function reintentar() {
        if (enCurso?.fallo) await resolver(enCurso);
    }

    // Respuesta de la ventana: "cuenta" o "dispositivo". Lanza un error si no se pudo guardar
    async function elegir(plan) {
        const m = enCurso;
        if (m?.cuenta == null || !sigueVigente(m)) return;
        if (plan === "cuenta") {
            reemplazarCopia(m, m.cuenta);
            return;
        }
        const dispositivo = filasDesdeLocal(copia.leer());
        await nube.reemplazarPlan(dispositivo.plan, dispositivo.compras);
        if (!sigueVigente(m)) return;
        reemplazarCopia(m, { ...m.cuenta, plan: dispositivo.plan, compras: dispositivo.compras });
    }

    function cancelar() {
        if (enCurso == null) return;
        enCurso = null;
        alCambiar(null);
    }

    // Otra pestaña cambió la copia
    function revisar() {
        if (enCurso != null) sigueVigente(enCurso);
    }

    return { empezar, reintentar, elegir, cancelar, revisar };
}
