// Al entrar en un dispositivo que ya tenía datos de antes de la cuenta: se suben, se pregunta
// con qué plan seguir, o se cargan los de la cuenta. Los favoritos, las alergias, lo agregado a mano
// en Compras y las semanas que la cuenta no tiene siempre se suman. Nada del dispositivo se reemplaza hasta que la cuenta confirmó el guardado.
import { ordenarAlergias } from "./alergias.js";
import { DIAS } from "./constantes.js";
import { aplicarCambio, diferencias, filasDesdeLocal, localDesdeFilas, tieneDatos } from "./datosCuenta.js";
import { esSimple } from "./simples.js";
import { enumerar } from "./textos.js";

// "lunes a jueves", "lunes y martes" o "lunes, miércoles y viernes"
function describirDias(plan) {
    const indices = DIAS.flatMap((dia, i) => plan.some(fila => fila.dia === dia.valor) ? [i] : []);
    const nombres = indices.map(i => DIAS[i].nombre.toLowerCase());
    if (nombres.length <= 1) return enumerar(nombres);
    const seguidos = indices.at(-1) - indices[0] === indices.length - 1;
    if (seguidos && nombres.length > 2) return `${nombres[0]} a ${nombres.at(-1)}`;
    return enumerar(nombres);
}

const semanasDe = (filas) => [...new Set(filas.map(fila => fila.semana))];
const deSemanas = (filas, semanas) => filas.filter(fila => semanas.includes(fila.semana));

// { recetas, simples, semanas, dias }: cuántas recetas y, aparte, cuántas cosas simples. Los días solo
// se dicen si es una semana
function describirPlan(plan) {
    const semanas = semanasDe(plan).length;
    const simples = plan.filter(fila => esSimple(fila.receta_id)).length;
    return { recetas: plan.length - simples, simples, semanas, dias: semanas === 1 ? describirDias(plan) : "" };
}

// `soloDispositivo`: semanas que la cuenta no tiene planificadas. `distintas`: están en los dos con
// otro contenido
function compararSemanas(dispositivo, cuenta) {
    const enLaCuenta = semanasDe(cuenta.plan);
    const [planesDispositivo, planesCuenta] = [localDesdeFilas(dispositivo).planes, localDesdeFilas(cuenta).planes];
    return {
        soloDispositivo: semanasDe([...dispositivo.plan, ...dispositivo.compras]).filter(semana => !enLaCuenta.includes(semana)),
        distintas: semanasDe(dispositivo.plan).filter(semana => enLaCuenta.includes(semana)
            && JSON.stringify(planesDispositivo[semana]) !== JSON.stringify(planesCuenta[semana])),
    };
}

// Lo que está solo en el dispositivo y no pisa nada de la cuenta
function cambiosQueSuman(dispositivo, cuenta) {
    const { soloDispositivo } = compararSemanas(dispositivo, cuenta);
    const [deAca, deLaCuenta] = [dispositivo, cuenta].map(({ perfiles: [perfil] }) => perfil.alergias);
    const agregadosEnLaCuenta = new Set(cuenta.agregados.map(({ semana, nombre }) => `${semana}|${nombre}`));
    const faltaAlguna = deAca.some(alergia => !deLaCuenta.includes(alergia));
    return [
        { tabla: "perfiles", filas: faltaAlguna ? [{ alergias: ordenarAlergias([...deLaCuenta, ...deAca]) }] : [] },
        { tabla: "favoritos", filas: favoritosNuevos(dispositivo, cuenta) },
        { tabla: "plan", filas: deSemanas(dispositivo.plan, soloDispositivo) },
        { tabla: "compras", filas: deSemanas(dispositivo.compras, soloDispositivo) },
        { tabla: "agregados", filas: dispositivo.agregados.filter(({ semana, nombre }) => !agregadosEnLaCuenta.has(`${semana}|${nombre}`)) },
    ].filter(({ filas }) => filas.length > 0).map(cambio => ({ ...cambio, accion: "poner" }));
}

// Los que están solo en el dispositivo
function favoritosNuevos(dispositivo, cuenta) {
    const enLaCuenta = new Set(cuenta.favoritos.map(fila => fila.receta_id));
    return dispositivo.favoritos.filter(fila => !enLaCuenta.has(fila.receta_id));
}

const conFavoritos = (filas, nuevos) => ({ ...filas, favoritos: [...filas.favoritos, ...nuevos] });

// Lo que está solo en el dispositivo y se pierde al quedarse con la cuenta (`cuenta` ya con lo que se suma)
function contarPerdidas(dispositivo, cuenta) {
    const cambios = diferencias(cuenta, dispositivo).filter(cambio => cambio.accion === "poner");
    const filasDe = (tabla) => cambios.find(cambio => cambio.tabla === tabla)?.filas ?? [];
    const [perfil] = filasDe("perfiles");
    return {
        pesos: filasDe("pesos").length,
        perfil: dispositivo.perfiles[0].sexo != null
            && ["sexo", "edad", "altura", "actividad", "meta", "reparto"].some(campo => perfil != null && campo in perfil),
        compras: filasDe("compras").length,
    };
}

// { accion: "subir" } | { accion: "cargar" } | { accion: "preguntar", planes, perdidas }.
// `planes` es null cuando no hay nada que elegir: la ventana solo informa qué se borra. Se elige una
// sola vez para todas las semanas distintas
export function decidirMigracion(dispositivo, cuenta) {
    if (!tieneDatos(dispositivo)) return { accion: "cargar" };
    if (!tieneDatos(cuenta)) return { accion: "subir" };

    const { distintas } = compararSemanas(dispositivo, cuenta);
    const seElige = distintas.length > 0;
    const perdidas = contarPerdidas(dispositivo, cambiosQueSuman(dispositivo, cuenta).reduce(aplicarCambio, cuenta));
    if (!seElige && Object.values(perdidas).every(cantidad => !cantidad)) return { accion: "cargar" };
    return {
        accion: "preguntar",
        planes: seElige
            ? { cuenta: describirPlan(deSemanas(cuenta.plan, distintas)), dispositivo: describirPlan(deSemanas(dispositivo.plan, distintas)) }
            : null,
        perdidas,
    };
}

function contar(cantidad, singular, plural) {
    return cantidad > 0 ? [`${cantidad} ${cantidad === 1 ? singular : plural}`] : [];
}

const contarPesos = (cantidad) => contar(cantidad, "registro de peso", "registros de peso");

// "Tenés 5 favoritos y un plan guardados acá. Entrá y los pasamos a tu cuenta.", o "" si no hay nada
export function describirGuardado({ favoritos, planes, pesos, perfil, alergias = [] }) {
    const conPlan = Object.keys(planes).length > 0;
    const partes = [
        ...contar(favoritos.length, "favorito", "favoritos"),
        ...(conPlan ? ["un plan"] : []),
        ...contarPesos(pesos.length),
        ...(perfil != null ? ["tu perfil"] : []),
    ];
    if (partes.length === 0) return alergias.length > 0 ? "Tenés tus alergias guardadas acá. Entrá y las pasamos a tu cuenta." : "";
    if (alergias.length > 0) partes.push("tus alergias");
    const unoSolo = partes.length === 1 && favoritos.length <= 1 && pesos.length <= 1;
    // Los favoritos solos se suman: no hay nada que avisar
    const siYaTiene = conPlan || pesos.length > 0 || perfil != null ? " Si ya tiene datos, te avisamos antes de borrar algo." : "";
    return `Tenés ${enumerar(partes)} ${unoSolo ? "guardado" : "guardados"} acá. Entrá y ${unoSolo ? "lo" : "los"} pasamos a tu cuenta.${siYaTiene}`;
}

// "3 registros de peso y tu perfil", o "" si no se pierde nada.
// Las compras viajan con el plan: con el del dispositivo no se pierden
export function describirPerdidas({ pesos, perfil, compras }, planElegido) {
    const partes = [
        ...contarPesos(pesos),
        ...(perfil ? ["tu perfil"] : []),
        ...(planElegido === "dispositivo" ? [] : contar(compras, "cambio en tus listas de compras", "cambios en tus listas de compras")),
    ];
    return enumerar(partes);
}

//   nube:          { traer, guardar, importar, reemplazarPlan }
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

    // Los favoritos que se hayan tocado mientras tanto quedan en la copia y se mandan al conectar
    function reemplazarCopia(m, filas) {
        copia.escribir(localDesdeFilas(conFavoritos(filas, favoritosNuevos(filasDesdeLocal(copia.leer()), filas))));
        terminar(m, filas);
        alTraer();
    }

    // Devuelve lo que queda en la cuenta. Si se corta en el medio, repetirlo no duplica nada
    async function sumar(m, cuenta, dispositivo) {
        const cambios = cambiosQueSuman(dispositivo, cuenta);
        for (const cambio of cambios) await nube.guardar(m.usuarioId, cambio);
        return cambios.reduce(aplicarCambio, cuenta);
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
                const sumada = await sumar(m, cuenta, dispositivo);
                if (!sigueVigente(m)) return;
                reemplazarCopia(m, sumada);
                if (sumada !== cuenta) alSubir();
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
            alFallar(error);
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
        const dispositivo = filasDesdeLocal(copia.leer());
        const sumada = await sumar(m, m.cuenta, dispositivo);
        if (!sigueVigente(m)) return;
        if (plan === "cuenta") {
            reemplazarCopia(m, sumada);
            return;
        }
        // Las semanas del dispositivo, con sus compras. Las que tiene solo la cuenta no se tocan
        const semanas = semanasDe(dispositivo.plan);
        const compras = deSemanas(dispositivo.compras, semanas);
        await nube.reemplazarPlan(dispositivo.plan, compras);
        if (!sigueVigente(m)) return;
        const deLasDemas = (filas) => filas.filter(fila => !semanas.includes(fila.semana));
        reemplazarCopia(m, {
            ...sumada,
            plan: [...deLasDemas(sumada.plan), ...dispositivo.plan],
            compras: [...deLasDemas(sumada.compras), ...compras],
        });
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
