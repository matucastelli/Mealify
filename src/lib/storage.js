import { ordenarAlergias } from "./alergias.js";
import { DIAS, FRANJAS, MAX_PERSONAS } from "./constantes.js";
import { actualizarClaves } from "./ingredientes.js";
import { PASOS_PORCIONES } from "./porciones.js";
import { claveDeSemana } from "./semana.js";

export function getFavoritos() {
    const datosGuardados = localStorage.getItem("favoritos");
    if (datosGuardados == null) {
        return [];
    } else {
        return JSON.parse(datosGuardados);
    }
}

export function toggleFavorito(receta) {
    const favoritos = getFavoritos();
    const yaEsFavorito = favoritos.some(fav => fav.id === receta.id);

    let nuevosFavoritos;
    if (yaEsFavorito) {
        nuevosFavoritos = favoritos.filter(fav => fav.id !== receta.id);
    } else {
        nuevosFavoritos = [...favoritos, receta];
    }

    localStorage.setItem("favoritos", JSON.stringify(nuevosFavoritos));
}

// Para deshacer: vuelve al final, que es el orden que usa la cuenta. Devuelve false si ya estaba
export function agregarFavorito(receta) {
    const favoritos = getFavoritos();
    if (favoritos.some(fav => fav.id === receta.id)) return false;
    localStorage.setItem("favoritos", JSON.stringify([...favoritos, receta]));
    return true;
}

/*-------- Plan --------*/

// El plan de una semana: { lunes: { desayuno: [item], ... }, ... }. Cada item es
// { id, porciones, simple? }, con el id como texto
export function crearPlanVacio() {
    return Object.fromEntries(DIAS.map(dia => [dia.valor, Object.fromEntries(FRANJAS.map(franja => [franja.valor, []]))]));
}

const esPorcionValida = (porciones) => PASOS_PORCIONES.includes(porciones);

// Completa lo que falte y descarta lo que esta versión no entiende. Los planes de antes tenían solo ids
function leerPlan(guardado) {
    const plan = crearPlanVacio();
    for (const [dia, franjas] of Object.entries(plan)) {
        for (const franja of Object.keys(franjas)) {
            const items = guardado?.[dia]?.[franja];
            if (!Array.isArray(items)) continue;
            franjas[franja] = items
                .map(item => typeof item === "object" && item != null ? item : { id: item })
                .filter(({ id }) => id != null)
                .map(({ id, porciones, simple }) => ({ id: String(id), porciones: esPorcionValida(porciones) ? porciones : 1, ...(simple && { simple }) }));
        }
    }
    return plan;
}

const estaVacio = (plan) => Object.values(plan).every(franjas => Object.values(franjas).every(items => items.length === 0));

// Antes había un solo plan y una sola lista de compras, sin fecha: eran los de la semana en curso.
// Se escribe lo nuevo antes de borrar lo viejo. Si lo nuevo ya está, lo viejo es de una pestaña
// que quedó abierta con la versión anterior, y se ignora
export function pasarAPlanesPorSemana(hoy = new Date()) {
    const viejas = ["plan", "comprasMarcadas", "comprasOcultas"].filter(clave => localStorage.getItem(clave) != null);
    if (viejas.length === 0) return;
    const leer = (clave) => JSON.parse(localStorage.getItem(clave) ?? "null");
    if (localStorage.getItem("planes") == null) {
        const plan = leerPlan(leer("plan"));
        guardarPlanes(estaVacio(plan) ? {} : { [claveDeSemana(hoy)]: plan });
    }
    if (localStorage.getItem("comprasPorSemana") == null) {
        guardarComprasPorSemana(sinVacias({ [claveDeSemana(hoy)]: { marcadas: leer("comprasMarcadas") ?? [], ocultas: leer("comprasOcultas") ?? [] } }));
    }
    viejas.forEach(clave => localStorage.removeItem(clave));
}

// Todas las semanas con recetas: { "AAAA-MM-DD": plan }
export function getPlanes() {
    pasarAPlanesPorSemana();
    const guardados = JSON.parse(localStorage.getItem("planes") ?? "{}");
    return Object.fromEntries(Object.keys(guardados).sort().map(semana => [semana, leerPlan(guardados[semana])]));
}

function guardarPlanes(planes) {
    localStorage.setItem("planes", JSON.stringify(planes));
}

export function getPlan(semana) {
    return getPlanes()[semana] ?? crearPlanVacio();
}

// Cambia la semana entera. Vacía no se guarda
export function guardarPlan(semana, plan) {
    const { [semana]: _, ...planes } = getPlanes();
    if (!estaVacio(plan)) planes[semana] = plan;
    guardarPlanes(planes);
}

const tiene = (items, id) => items.some(item => item.id === id);

// Devuelve false si la receta ya estaba en esa comida
export function asignarReceta(item, semana, dia, franja) {
    return insertarReceta(item, semana, dia, franja, Infinity);
}

export function eliminarReceta(id, semana, dia, franja) {
    const plan = getPlan(semana);
    plan[dia][franja] = plan[dia][franja].filter(item => item.id !== id);
    guardarPlan(semana, plan);
}

// La pone en ese lugar de la franja (para deshacer). Devuelve false si ya estaba
export function insertarReceta(item, semana, dia, franja, indice) {
    const plan = getPlan(semana);
    if (tiene(plan[dia][franja], item.id)) return false;
    plan[dia][franja].splice(indice, 0, item);
    guardarPlan(semana, plan);
    return true;
}

export function cambiarPorciones(id, semana, dia, franja, porciones) {
    const plan = getPlan(semana);
    if (!tiene(plan[dia][franja], id) || !esPorcionValida(porciones)) return;
    plan[dia][franja] = plan[dia][franja].map(item => item.id === id ? { ...item, porciones } : item);
    guardarPlan(semana, plan);
}

// Dentro de la misma semana. Sin índice de destino, la receta va al final de la franja
export function moverReceta(id, semana, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino = Infinity) {
    const plan = getPlan(semana);
    const mismaFranja = diaOrigen === diaDestino && franjaOrigen === franjaDestino;
    const item = plan[diaOrigen][franjaOrigen].find(guardado => guardado.id === id);
    if (item == null || (!mismaFranja && tiene(plan[diaDestino][franjaDestino], id))) return false;
    plan[diaOrigen][franjaOrigen] = plan[diaOrigen][franjaOrigen].filter(guardado => guardado.id !== id);
    plan[diaDestino][franjaDestino].splice(indiceDestino, 0, item);
    guardarPlan(semana, plan);
    return true;
}

/*-------- Compras --------*/

// Lo tildado y lo limpiado de cada semana: { "AAAA-MM-DD": { marcadas, ocultas, faltan? } }. `faltan` es
// lo que se daba por hecho que había en casa (aceite, sal) y no hay; si no hay nada, no se guarda.
// La clave de un ingrediente era "nombre|unidad" y después el nombre tal como venía en la receta;
// ahora es el nombre limpio (ver ingredientes.js). Lo guardado de antes se pasa al leerlo
export function getComprasPorSemana() {
    pasarAPlanesPorSemana();
    const guardadas = JSON.parse(localStorage.getItem("comprasPorSemana") ?? "{}");
    return Object.fromEntries(Object.keys(guardadas).sort().map(semana => [semana, leerCompras(guardadas[semana])]));
}

function leerCompras(guardadas) {
    const limpiar = (claves) => actualizarClaves((claves ?? []).map(clave => clave.includes("|") ? clave.slice(0, clave.lastIndexOf("|")) : clave));
    return conFaltan({ marcadas: limpiar(guardadas?.marcadas), ocultas: limpiar(guardadas?.ocultas) }, limpiar(guardadas?.faltan));
}

// Una clave está en una sola de las tres listas: lo comprado ya no falta
function conFaltan({ marcadas, ocultas }, faltan = []) {
    const quedan = [...new Set(faltan)].filter(clave => !marcadas.includes(clave) && !ocultas.includes(clave));
    return { marcadas, ocultas, ...(quedan.length > 0 && { faltan: quedan }) };
}

const sinVacias = (compras) => Object.fromEntries(Object.entries(compras).filter(([, { marcadas, ocultas, faltan = [] }]) => marcadas.length + ocultas.length + faltan.length > 0));

function guardarComprasPorSemana(compras) {
    localStorage.setItem("comprasPorSemana", JSON.stringify(compras));
}

export function getCompras(semana) {
    pasarAPlanesPorSemana();
    return leerCompras(JSON.parse(localStorage.getItem("comprasPorSemana") ?? "{}")[semana]);
}

export function guardarCompras(semana, { marcadas, ocultas, faltan }) {
    pasarAPlanesPorSemana();
    const guardadas = JSON.parse(localStorage.getItem("comprasPorSemana") ?? "{}");
    guardarComprasPorSemana(sinVacias({ ...guardadas, [semana]: conFaltan({ marcadas, ocultas }, faltan) }));
}

export function toggleCompra(semana, clave) {
    const { marcadas, ocultas, faltan } = getCompras(semana);
    guardarCompras(semana, {
        marcadas: marcadas.includes(clave) ? marcadas.filter(item => item !== clave) : [...marcadas, clave],
        ocultas,
        faltan,
    });
}

// Limpiar es pasar de "marcadas" a "ocultas"; restaurar, al revés
export function pasarCompras(semana, claves, destino) {
    const { marcadas, ocultas, faltan } = getCompras(semana);
    const quedan = (lista) => lista.filter(clave => !claves.includes(clave));
    const compras = { marcadas: quedan(marcadas), ocultas: quedan(ocultas), faltan };
    guardarCompras(semana, { ...compras, [destino]: [...compras[destino], ...claves] });
}

// Vuelven a pendientes. Las que además están en `aFaltan` son de las que se dan por hecho que hay en casa:
// sin anotarlas, irían a "Seguro ya tenés"
export function mostrarCompras(semana, claves, aFaltan = []) {
    const { marcadas, ocultas, faltan = [] } = getCompras(semana);
    const quedan = (lista) => lista.filter(clave => !claves.includes(clave));
    guardarCompras(semana, { marcadas: quedan(marcadas), ocultas: quedan(ocultas), faltan: [...faltan, ...aFaltan] });
}

// Vuelve a "Seguro ya tenés"
export function sacarDeFaltan(semana, clave) {
    const { faltan = [], ...compras } = getCompras(semana);
    guardarCompras(semana, { ...compras, faltan: faltan.filter(item => item !== clave) });
}

// Para una semana que se vacía o se reemplaza
export function borrarCompras(semana) {
    guardarCompras(semana, { marcadas: [], ocultas: [] });
}

// Los pasillos plegados de cada semana: { "AAAA-MM-DD": ["Verdulería"] }. Solo en este dispositivo
export function getPasillosPlegados() {
    try {
        const plegados = JSON.parse(localStorage.getItem("pasillosPlegados") ?? "{}");
        return Object.fromEntries(Object.entries(plegados ?? {}).filter(([, pasillos]) => Array.isArray(pasillos)));
    } catch {
        return {};
    }
}

// Los de las semanas que ya pasaron se olvidan
export function guardarPasillosPlegados(plegados, actual) {
    const vigentes = Object.entries(plegados).filter(([semana, pasillos]) => semana >= actual && pasillos.length > 0);
    try {
        localStorage.setItem("pasillosPlegados", JSON.stringify(Object.fromEntries(vigentes)));
    } catch {
        // localStorage lleno o no disponible: queda solo en memoria
    }
}

/*-------- Personas, perfil y pesos --------*/

// Para cuántas personas se cocina: solo cambia las cantidades de la lista de compras
export function getPersonas() {
    try {
        const personas = Number(localStorage.getItem("personas"));
        return Number.isInteger(personas) && personas >= 1 && personas <= MAX_PERSONAS ? personas : 1;
    } catch {
        return 1;
    }
}

export function guardarPersonas(personas) {
    try {
        localStorage.setItem("personas", String(personas));
    } catch {
        // localStorage lleno o no disponible: queda solo en memoria
    }
}

// Perfil para el objetivo diario: { sexo, edad, altura, peso, actividad, meta, reparto }.
// `reparto: null` es el recomendado. null si todavía no se cargó
export function getPerfil() {
    try {
        const datosGuardados = localStorage.getItem("perfil");
        return datosGuardados == null ? null : JSON.parse(datosGuardados);
    } catch {
        return null;
    }
}

export function guardarPerfil(perfil) {
    try {
        localStorage.setItem("perfil", JSON.stringify(perfil));
    } catch {
        // localStorage lleno o no disponible: el perfil queda solo en memoria
    }
}

// true si en la bienvenida se tocó "Ahora no": no se vuelve a ofrecer
export function getPerfilOmitido() {
    try {
        return localStorage.getItem("perfilOmitido") === "true";
    } catch {
        return false;
    }
}

export function omitirPerfil() {
    try {
        localStorage.setItem("perfilOmitido", "true");
    } catch {
        // localStorage no disponible
    }
}

// Pesos cargados en Mi progreso: [{ fecha: "AAAA-MM-DD", kg }], ordenados por fecha
export function getPesos() {
    try {
        const datosGuardados = localStorage.getItem("pesos");
        return datosGuardados == null ? [] : JSON.parse(datosGuardados);
    } catch {
        return [];
    }
}

export function guardarPesos(pesos) {
    try {
        localStorage.setItem("pesos", JSON.stringify(pesos));
    } catch {
        // localStorage lleno o no disponible: los pesos quedan solo en memoria
    }
}

// Alergias propias: ["lacteos", "mani"] (ver alergias.js)
export function getAlergias() {
    try {
        const alergias = JSON.parse(localStorage.getItem("alergias") ?? "[]");
        return Array.isArray(alergias) ? ordenarAlergias(alergias) : [];
    } catch {
        return [];
    }
}

export function guardarAlergias(alergias) {
    try {
        localStorage.setItem("alergias", JSON.stringify(alergias));
    } catch {
        // localStorage lleno o no disponible: quedan solo en memoria
    }
}

// Con cuenta, lo de localStorage es una copia. Acá va el id de su dueño; null si son datos
// de antes de tener cuenta
export function getCuentaLocal() {
    return localStorage.getItem("cuentaLocal");
}

export function cambiarCuentaLocal(usuarioId) {
    localStorage.setItem("cuentaLocal", usuarioId);
}

export function leerDatosLocales() {
    return {
        favoritos: getFavoritos(),
        planes: getPlanes(),
        compras: getComprasPorSemana(),
        personas: getPersonas(),
        perfil: getPerfil(),
        perfilOmitido: getPerfilOmitido(),
        pesos: getPesos(),
        alergias: getAlergias(),
    };
}

export function escribirDatosLocales({ favoritos, planes, compras, personas, perfil, perfilOmitido, pesos, alergias }) {
    localStorage.setItem("favoritos", JSON.stringify(favoritos));
    guardarPlanes(planes);
    guardarComprasPorSemana(compras);
    localStorage.setItem("personas", String(personas));
    localStorage.setItem("pesos", JSON.stringify(pesos));
    localStorage.setItem("alergias", JSON.stringify(alergias));
    if (perfil == null) localStorage.removeItem("perfil");
    else localStorage.setItem("perfil", JSON.stringify(perfil));
    if (perfilOmitido) localStorage.setItem("perfilOmitido", "true");
    else localStorage.removeItem("perfilOmitido");
}

// El cache de recetas queda: no es personal
export function borrarDatosLocales() {
    ["favoritos", "planes", "comprasPorSemana", "plan", "comprasMarcadas", "comprasOcultas", "pasillosPlegados", "personas", "perfil", "perfilOmitido", "pesos", "alergias", "cuentaLocal"]
        .forEach(clave => localStorage.removeItem(clave));
}
