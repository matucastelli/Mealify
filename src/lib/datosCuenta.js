// Pasa los datos de la forma de localStorage a las filas de las tablas y al revés, y compara
// dos versiones para saber qué cambió (funciones puras, sin React, storage ni red).
import { ordenarAlergias } from "./alergias.js";
import { DIAS, FRANJAS } from "./constantes.js";
import { claveIngrediente } from "./ingredientes.js";
import { crearPlanVacio } from "./storage.js";

const CAMPOS_PERFIL = ["sexo", "edad", "altura", "actividad", "meta", "reparto"];
// Las recetas al azar llegan completas: en la cuenta va solo lo que usan las tarjetas
const CAMPOS_RECETA = ["id", "title", "image", "imageType", "dishTypes"];
const CAMPOS_SIMPLE = ["nombre", "calorias", "proteinas", "grasas", "carbohidratos"];

// `clave`: columnas que identifican la fila dentro de la cuenta (el perfil es una sola).
// `orden`: cómo se piden. No puede haber empates: si son muchas, se traen en varias partes
export const TABLAS = {
    perfiles: { clave: [], columnas: [...CAMPOS_PERFIL, "personas", "perfil_omitido", "alergias"], orden: [] },
    favoritos: { clave: ["receta_id"], columnas: ["receta_id", "receta"], orden: ["creado", "receta_id"] },
    plan: {
        clave: ["semana", "dia", "franja", "receta_id"],
        columnas: ["semana", "dia", "franja", "receta_id", "orden", "porciones", "simple"],
        orden: ["semana", "dia", "franja", "receta_id"],
    },
    compras: { clave: ["semana", "clave"], columnas: ["semana", "clave", "estado"], orden: ["semana", "clave"] },
    // Lo que se suma a mano a la lista de compras
    agregados: { clave: ["semana", "nombre"], columnas: ["semana", "nombre", "estado", "orden"], orden: ["semana", "nombre"] },
    pesos: { clave: ["fecha"], columnas: ["fecha", "kg"], orden: ["fecha"] },
};

const PERFIL_VACIO = {
    ...Object.fromEntries(CAMPOS_PERFIL.map(campo => [campo, null])),
    personas: 1,
    perfil_omitido: false,
    alergias: [],
};

const FILAS_VACIAS = { perfiles: [PERFIL_VACIO], favoritos: [], plan: [], compras: [], agregados: [], pesos: [] };

// Filas anotadas en el dispositivo, quizás por una versión anterior de la app a la que le falta una tabla. null si no sirven
export function repararFilas(filas) {
    if (typeof filas !== "object" || filas == null) return null;
    const completas = { ...FILAS_VACIAS, ...filas };
    const sirven = Object.keys(FILAS_VACIAS).every(tabla => Array.isArray(completas[tabla])) && completas.perfiles.length === 1;
    return sirven ? { ...completas, perfiles: [{ ...PERFIL_VACIO, ...completas.perfiles[0] }] } : null;
}

const iguales = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const claveDe = (tabla, fila) => JSON.stringify(TABLAS[tabla].clave.map(columna => fila[columna]));
const elegir = (objeto, campos) => Object.fromEntries(campos.filter(campo => objeto[campo] !== undefined).map(campo => [campo, objeto[campo]]));

// jsonb no conserva el orden de las propiedades: se rearman siempre igual para poder comparar
function ordenarReparto(reparto) {
    return reparto == null ? null : { proteinaPorKg: reparto.proteinaPorKg, grasasPct: reparto.grasasPct };
}

const ordenarSimple = (simple) => simple == null ? null : elegir(simple, CAMPOS_SIMPLE);

// Si dos claves pasan a ser la misma gana la de más peso, igual que en filasDesdeLocal
const PESO_ESTADO = { falta: 0, marcada: 1, oculta: 2 };

// Una cuenta puede tener compras guardadas con nombres de antes
function unificarCompras(compras) {
    const porClave = new Map();
    for (const { semana, clave, estado } of compras) {
        const actual = claveIngrediente(clave);
        const unica = `${semana}|${actual}`;
        const previa = porClave.get(unica);
        if (previa == null || PESO_ESTADO[previa.estado] <= PESO_ESTADO[estado]) porClave.set(unica, { semana, clave: actual, estado });
    }
    return [...porClave.values()];
}

// Lo que llega de la base. Una cuenta nueva todavía no tiene la fila del perfil
export function filasDesdeCuenta(tablas) {
    return {
        ...tablas,
        perfiles: tablas.perfiles.length > 0
            ? tablas.perfiles.map(fila => ({ ...fila, reparto: ordenarReparto(fila.reparto), alergias: ordenarAlergias(fila.alergias ?? []) }))
            : [PERFIL_VACIO],
        favoritos: tablas.favoritos.map(fila => ({ ...fila, receta: elegir(fila.receta, CAMPOS_RECETA) })),
        plan: tablas.plan.map(fila => ({ ...fila, simple: ordenarSimple(fila.simple) })),
        compras: unificarCompras(tablas.compras),
    };
}

// Cambios para que en la cuenta no queden compras con nombres de antes. Si quedara la fila vieja,
// lo que se destilda volvería a aparecer tildado
export function limpiezaDeCompras(tablas) {
    const filas = filasDesdeCuenta(tablas);
    return diferencias({ ...filas, compras: tablas.compras }, filas);
}

// Posiciones de la subsecuencia creciente más larga: las recetas que no hace falta mover
function posicionesFijas(ordenes) {
    const largo = [];
    const anterior = [];
    let ultima = -1;
    ordenes.forEach((orden, i) => {
        if (orden == null) return;
        largo[i] = 1;
        anterior[i] = -1;
        for (let j = 0; j < i; j++) {
            if (ordenes[j] != null && ordenes[j] < orden && largo[j] + 1 > largo[i]) {
                largo[i] = largo[j] + 1;
                anterior[i] = j;
            }
        }
        if (ultima === -1 || largo[i] > largo[ultima]) ultima = i;
    });
    const fijas = new Set();
    for (let i = ultima; i !== -1; i = anterior[i]) fijas.add(i);
    return fijas;
}

// Número de orden de cada receta de una franja. Las que siguen en su lugar conservan el suyo y
// las nuevas o movidas toman uno intermedio: así, mover una receta cambia una sola fila
export function asignarOrdenes(ids, ordenPrevio) {
    const previos = ids.map(id => ordenPrevio.get(id));
    const fijas = posicionesFijas(previos);
    const ordenes = previos.map((orden, i) => fijas.has(i) ? orden : null);

    for (let i = 0; i < ordenes.length; i++) {
        if (ordenes[i] != null) continue;
        let fin = i;
        while (fin < ordenes.length && ordenes[fin] == null) fin++;
        const cantidad = fin - i;
        const antes = i > 0 ? ordenes[i - 1] : null;
        const despues = fin < ordenes.length ? ordenes[fin] : null;
        for (let k = 0; k < cantidad; k++) {
            if (antes == null && despues == null) ordenes[i + k] = k;
            else if (despues == null) ordenes[i + k] = antes + k + 1;
            else if (antes == null) ordenes[i + k] = despues - (cantidad - k);
            else ordenes[i + k] = antes + (despues - antes) * (k + 1) / (cantidad + 1);
        }
        i = fin;
    }

    // Después de muchos movimientos en el mismo lugar no quedan decimales en el medio: se renumera
    const enOrden = ordenes.every((orden, i) => i === 0 || orden > ordenes[i - 1]);
    return enOrden ? ordenes : ids.map((_, i) => i);
}

const esConocida = ({ dia, franja }) => DIAS.some(d => d.valor === dia) && FRANJAS.some(f => f.valor === franja);

// `previas` son las últimas filas conocidas: de ahí sale el orden de las recetas del plan
export function filasDesdeLocal(datos, previas = FILAS_VACIAS) {
    const { favoritos, planes, compras, agregados, personas, perfil, perfilOmitido, pesos, alergias } = datos;

    // El perfil nunca se borra desde la app: si acá no está, queda como estaba en la cuenta.
    // El peso no va: es el último de `pesos`
    const camposPerfil = perfil == null
        ? elegir(previas.perfiles[0], CAMPOS_PERFIL)
        : { ...Object.fromEntries(CAMPOS_PERFIL.map(campo => [campo, perfil[campo] ?? null])), reparto: ordenarReparto(perfil.reparto) };

    // De una vez: con muchas semanas, buscar las de cada comida entre todas se nota
    const ordenesPrevios = new Map();
    for (const { semana, dia, franja, receta_id, orden } of previas.plan) {
        const comida = `${semana}|${dia}|${franja}`;
        if (!ordenesPrevios.has(comida)) ordenesPrevios.set(comida, new Map());
        ordenesPrevios.get(comida).set(receta_id, orden);
    }
    const filasPlan = Object.entries(planes).flatMap(([semana, plan]) => DIAS.flatMap(({ valor: dia }) => FRANJAS.flatMap(({ valor: franja }) => {
        const items = plan[dia][franja];
        const ordenes = asignarOrdenes(items.map(item => item.id), ordenesPrevios.get(`${semana}|${dia}|${franja}`) ?? new Map());
        return items.map(({ id, porciones, simple }, i) => ({ semana, dia, franja, receta_id: id, orden: ordenes[i], porciones, simple: ordenarSimple(simple) }));
    })));
    // Lo que cargó una versión más nueva y acá no se entiende se deja como está en la cuenta
    const desconocidas = previas.plan.filter(fila => !esConocida(fila));

    return {
        perfiles: [{ ...camposPerfil, personas, perfil_omitido: perfilOmitido, alergias }],
        favoritos: favoritos.map(receta => ({ receta_id: String(receta.id), receta: elegir(receta, CAMPOS_RECETA) })),
        plan: [...filasPlan, ...desconocidas],
        compras: Object.entries(compras).flatMap(([semana, { marcadas, ocultas, faltan = [] }]) => [
            ...ocultas.map(clave => ({ semana, clave, estado: "oculta" })),
            ...marcadas.filter(clave => !ocultas.includes(clave)).map(clave => ({ semana, clave, estado: "marcada" })),
            ...faltan.filter(clave => !ocultas.includes(clave) && !marcadas.includes(clave)).map(clave => ({ semana, clave, estado: "falta" })),
        ]),
        agregados: Object.entries(agregados).flatMap(([semana, propios]) => propios.map(({ nombre, estado, orden }) => ({ semana, nombre, estado, orden }))),
        // La tabla guarda un decimal
        pesos: pesos.map(({ fecha, kg }) => ({ fecha, kg: Math.round(kg * 10) / 10 })),
    };
}

export function localDesdeFilas({ perfiles: [fila], favoritos, plan, compras, agregados, pesos }) {
    // Por semana y en orden: así dos copias iguales se escriben igual
    const planes = {};
    plan.filter(esConocida)
        .sort((a, b) => a.semana.localeCompare(b.semana) || a.orden - b.orden || a.receta_id.localeCompare(b.receta_id))
        .forEach(({ semana, dia, franja, receta_id, porciones, simple }) => {
            planes[semana] ??= crearPlanVacio();
            planes[semana][dia][franja].push({ id: receta_id, porciones, ...(simple && { simple }) });
        });

    const comprasLocales = {};
    [...compras]
        .sort((a, b) => a.semana.localeCompare(b.semana) || (a.clave < b.clave ? -1 : 1))
        .forEach(({ semana, clave, estado }) => {
            comprasLocales[semana] ??= { marcadas: [], ocultas: [] };
            const lista = { oculta: "ocultas", falta: "faltan" }[estado] ?? "marcadas";
            (comprasLocales[semana][lista] ??= []).push(clave);
        });
    const agregadosLocales = {};
    [...agregados]
        .sort((a, b) => a.semana.localeCompare(b.semana) || a.orden - b.orden || (a.nombre < b.nombre ? -1 : 1))
        .forEach(({ semana, nombre, estado, orden }) => (agregadosLocales[semana] ??= []).push({ nombre, estado, orden }));
    const pesosLocales = pesos.map(({ fecha, kg }) => ({ fecha, kg })).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const { sexo, edad, altura, actividad, meta, reparto } = fila;

    return {
        favoritos: favoritos.map(({ receta }) => receta),
        planes,
        compras: comprasLocales,
        agregados: agregadosLocales,
        personas: fila.personas,
        // Sin todos los datos no se puede calcular el objetivo: es como no tener perfil
        perfil: sexo == null || pesosLocales.length === 0
            ? null
            : { sexo, edad, altura, peso: pesosLocales.at(-1).kg, actividad, meta, reparto },
        perfilOmitido: fila.perfil_omitido,
        pesos: pesosLocales,
        alergias: fila.alergias,
    };
}

// Cambios para pasar de unas filas a otras: [{ tabla, accion: "poner" | "sacar", filas }].
// "poner" crea la fila o cambia solo las columnas distintas: si otro dispositivo cambió otra
// columna del perfil, quedan los dos cambios. Va antes que "sacar": si se corta en el medio de
// mover una receta, queda repetida y no perdida
export function diferencias(antes, despues) {
    const poner = [];
    const sacar = [];
    for (const tabla of Object.keys(TABLAS)) {
        const previas = new Map(antes[tabla].map(fila => [claveDe(tabla, fila), fila]));
        const nuevas = new Set(despues[tabla].map(fila => claveDe(tabla, fila)));
        const cambiadas = despues[tabla].flatMap(fila => {
            const previa = previas.get(claveDe(tabla, fila));
            const columnas = Object.keys(fila).filter(columna => !iguales(fila[columna], previa?.[columna]));
            return columnas.length > 0 ? [elegir(fila, [...TABLAS[tabla].clave, ...columnas])] : [];
        });
        const sobrantes = antes[tabla].filter(fila => !nuevas.has(claveDe(tabla, fila)));
        if (cambiadas.length > 0) poner.push({ tabla, accion: "poner", filas: cambiadas });
        if (sobrantes.length > 0) sacar.push({ tabla, accion: "sacar", filas: sobrantes });
    }
    return [...poner, ...sacar];
}

export function aplicarCambio(filas, { tabla, accion, filas: cambiadas }) {
    const porClave = new Map(filas[tabla].map(fila => [claveDe(tabla, fila), fila]));
    for (const fila of cambiadas) {
        const clave = claveDe(tabla, fila);
        if (accion === "sacar") porClave.delete(clave);
        else porClave.set(clave, { ...porClave.get(clave), ...fila });
    }
    return { ...filas, [tabla]: [...porClave.values()] };
}

// Personas y "Ahora no" no cuentan: no vale la pena preguntar qué hacer con eso
export function tieneDatos({ perfiles: [perfil], favoritos, plan, compras, agregados, pesos }) {
    return perfil.sexo != null || perfil.alergias.length > 0 || [favoritos, plan, compras, agregados, pesos].some(filas => filas.length > 0);
}
