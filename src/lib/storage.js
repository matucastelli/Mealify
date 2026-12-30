import { ordenarAlergias } from "./alergias.js";
import { local } from "./almacen.js";
import { DIAS, FRANJAS, MAX_PERSONAS } from "./constantes.js";
import { actualizarClaves } from "./ingredientes.js";
import { ACTIVIDADES, METAS, SEXOS } from "./macros.js";
import { claveDeSemana } from "./semana.js";

// Lo guardado puede estar dañado: cada lectura se queda con lo que tiene la forma esperada (ver almacen.js)
const esObjeto = (dato) => typeof dato === "object" && dato != null && !Array.isArray(dato);
const listaDe = (sirve) => (datos) => Array.isArray(datos) ? datos.filter(sirve) : undefined;
const textos = listaDe(dato => typeof dato === "string");
// { "AAAA-MM-DD": ... }, en orden
const semanas = (datos) => esObjeto(datos)
    ? Object.fromEntries(Object.entries(datos).filter(([semana, dato]) => /^\d{4}-\d{2}-\d{2}$/.test(semana) && dato != null).sort(([a], [b]) => a < b ? -1 : 1))
    : undefined;

const escribirDatos = (clave, datos, opciones) => local.escribir(clave, JSON.stringify(datos), opciones);

export function getFavoritos() {
    return local.leerDatos("favoritos", [], listaDe(receta => esObjeto(receta) && receta.id != null));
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

    escribirDatos("favoritos", nuevosFavoritos);
}

// Para deshacer: vuelve al final, que es el orden que usa la cuenta. Devuelve false si ya estaba
export function agregarFavorito(receta) {
    const favoritos = getFavoritos();
    if (favoritos.some(fav => fav.id === receta.id)) return false;
    escribirDatos("favoritos", [...favoritos, receta]);
    return true;
}

/*-------- Plan --------*/

// El plan de una semana: { lunes: { desayuno: [item], ... }, ... }. Cada item es
// { id, porciones, simple? }, con el id como texto
export function crearPlanVacio() {
    return Object.fromEntries(DIAS.map(dia => [dia.valor, Object.fromEntries(FRANJAS.map(franja => [franja.valor, []]))]));
}

// Acepta de medio en medio, aunque no se pueda elegir 3½: puede venir de una versión más nueva
const esPorcionValida = (porciones) => typeof porciones === "number" && porciones >= 0.5 && porciones <= 12 && Number.isInteger(porciones * 2);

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
                .map(({ id, porciones, simple }) => ({ id: String(id), porciones: esPorcionValida(porciones) ? porciones : 1, ...(esObjeto(simple) && { simple }) }));
        }
    }
    return plan;
}

const estaVacio = (plan) => Object.values(plan).every(franjas => Object.values(franjas).every(items => items.length === 0));

// Antes había un solo plan y una sola lista de compras, sin fecha: eran los de la semana en curso.
// Se escribe lo nuevo antes de borrar lo viejo. Si lo nuevo ya está, lo viejo es de una pestaña
// que quedó abierta con la versión anterior, y se ignora
export function pasarAPlanesPorSemana(hoy = new Date()) {
    const viejas = ["plan", "comprasMarcadas", "comprasOcultas"].filter(clave => local.leer(clave) != null);
    if (viejas.length === 0) return;
    if (local.leer("planes") == null) {
        const plan = leerPlan(local.leerDatos("plan", null, datos => esObjeto(datos) ? datos : undefined));
        guardarPlanes(estaVacio(plan) ? {} : { [claveDeSemana(hoy)]: plan });
    }
    if (local.leer("comprasPorSemana") == null) {
        guardarComprasPorSemana(sinVacias({ [claveDeSemana(hoy)]: { marcadas: local.leerDatos("comprasMarcadas", [], textos), ocultas: local.leerDatos("comprasOcultas", [], textos) } }));
    }
    viejas.forEach(clave => local.borrar(clave));
}

// Todas las semanas con recetas: { "AAAA-MM-DD": plan }
export function getPlanes() {
    pasarAPlanesPorSemana();
    const guardados = local.leerDatos("planes", {}, semanas);
    return Object.fromEntries(Object.entries(guardados).map(([semana, plan]) => [semana, leerPlan(plan)]));
}

function guardarPlanes(planes) {
    escribirDatos("planes", planes);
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

// `origen` y `destino` son { semana, dia, franja }. Sin índice de destino, la receta va al final de la franja
export function moverReceta(id, origen, destino, indiceDestino = Infinity) {
    const plan = getPlan(origen.semana);
    const mismaSemana = origen.semana === destino.semana;
    const mismaFranja = mismaSemana && origen.dia === destino.dia && origen.franja === destino.franja;
    const planDestino = mismaSemana ? plan : getPlan(destino.semana);
    const item = plan[origen.dia][origen.franja].find(guardado => guardado.id === id);
    if (item == null || (!mismaFranja && tiene(planDestino[destino.dia][destino.franja], id))) return false;
    plan[origen.dia][origen.franja] = plan[origen.dia][origen.franja].filter(guardado => guardado.id !== id);
    planDestino[destino.dia][destino.franja].splice(indiceDestino, 0, item);
    // Primero a donde va: si se cortara en el medio, no se pierde
    if (!mismaSemana) guardarPlan(destino.semana, planDestino);
    guardarPlan(origen.semana, plan);
    return true;
}

/*-------- Compras --------*/

// Lo tildado y lo limpiado de cada semana: { "AAAA-MM-DD": { marcadas, ocultas, faltan? } }. `faltan` es
// lo que se daba por hecho que había en casa (aceite, sal) y no hay; si no hay nada, no se guarda.
// La clave de un ingrediente era "nombre|unidad" y después el nombre tal como venía en la receta;
// ahora es el nombre limpio (ver ingredientes.js). Lo guardado de antes se pasa al leerlo
export function getComprasPorSemana() {
    return Object.fromEntries(Object.entries(leerComprasGuardadas()).map(([semana, compras]) => [semana, leerCompras(compras)]));
}

function leerComprasGuardadas() {
    pasarAPlanesPorSemana();
    return local.leerDatos("comprasPorSemana", {}, semanas);
}

function leerCompras(guardadas) {
    const limpiar = (claves) => actualizarClaves((textos(claves) ?? []).map(clave => clave.includes("|") ? clave.slice(0, clave.lastIndexOf("|")) : clave));
    return conFaltan({ marcadas: limpiar(guardadas?.marcadas), ocultas: limpiar(guardadas?.ocultas) }, limpiar(guardadas?.faltan));
}

// Una clave está en una sola de las tres listas: lo comprado ya no falta
function conFaltan({ marcadas, ocultas }, faltan = []) {
    const quedan = [...new Set(faltan)].filter(clave => !marcadas.includes(clave) && !ocultas.includes(clave));
    return { marcadas, ocultas, ...(quedan.length > 0 && { faltan: quedan }) };
}

const sinVacias = (compras) => Object.fromEntries(Object.entries(compras).filter(([, { marcadas, ocultas, faltan = [] }]) => marcadas.length + ocultas.length + faltan.length > 0));

function guardarComprasPorSemana(compras) {
    escribirDatos("comprasPorSemana", compras);
}

export function getCompras(semana) {
    return leerCompras(leerComprasGuardadas()[semana]);
}

export function guardarCompras(semana, { marcadas, ocultas, faltan }) {
    guardarComprasPorSemana(sinVacias({ ...getComprasPorSemana(), [semana]: conFaltan({ marcadas, ocultas }, faltan) }));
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

/*-------- Compras: lo agregado a mano --------*/

// Papel, pan: { "AAAA-MM-DD": [{ nombre, estado, orden }] }. En la lista se mezclan con los ingredientes: su clave
// lleva este prefijo, que ningún ingrediente tiene
const PREFIJO_PROPIO = "tuyo:";
export const MAXIMO_NOMBRE_PROPIO = 60;
const ESTADOS_PROPIOS = ["pendiente", "marcada", "oculta"];

export const clavePropia = (nombre) => PREFIJO_PROPIO + nombre;
export const esPropia = (clave) => clave.startsWith(PREFIJO_PROPIO);

// Para comparar: "Pan" y "pan" son lo mismo
const igualado = (nombre) => nombre.toLocaleLowerCase("es");

function leerAgregados(guardados) {
    const vistos = new Set();
    return (Array.isArray(guardados) ? guardados : [])
        .filter(agregado => typeof agregado?.nombre === "string" && agregado.nombre.trim() === agregado.nombre && agregado.nombre !== "" && [...agregado.nombre].length <= MAXIMO_NOMBRE_PROPIO)
        .filter(({ nombre }) => !vistos.has(nombre) && vistos.add(nombre))
        .map(({ nombre, estado, orden }) => ({ nombre, estado: ESTADOS_PROPIOS.includes(estado) ? estado : "pendiente", orden: Number.isFinite(orden) ? orden : 0 }))
        .sort((a, b) => a.orden - b.orden || (a.nombre < b.nombre ? -1 : 1));
}

export function getAgregados() {
    const guardados = Object.entries(local.leerDatos("agregadosPorSemana", {}, semanas)).map(([semana, agregados]) => [semana, leerAgregados(agregados)]);
    return Object.fromEntries(guardados.filter(([, agregados]) => agregados.length > 0));
}

function guardarAgregados(semana, agregados) {
    escribirDatos("agregadosPorSemana", { ...getAgregados(), [semana]: agregados });
}

// Devuelve false si ya estaba en la lista. Lo que ya se había comprado vuelve a pendientes
export function agregarPropio(semana, texto) {
    const nombre = [...texto.trim().replace(/\s+/g, " ")].slice(0, MAXIMO_NOMBRE_PROPIO).join("").trim();
    if (nombre === "") return false;
    const agregados = getAgregados()[semana] ?? [];
    const previo = agregados.find(agregado => igualado(agregado.nombre) === igualado(nombre));
    if (previo?.estado === "pendiente") return false;
    if (previo) cambiarPropios(semana, [clavePropia(previo.nombre)], "pendiente");
    else guardarAgregados(semana, [...agregados, { nombre, estado: "pendiente", orden: (agregados.at(-1)?.orden ?? -1) + 1 }]);
    return true;
}

export function cambiarPropios(semana, claves, estado) {
    if (claves.length === 0) return;
    guardarAgregados(semana, (getAgregados()[semana] ?? []).map(agregado => claves.includes(clavePropia(agregado.nombre)) ? { ...agregado, estado } : agregado));
}

export function quitarPropio(semana, clave) {
    guardarAgregados(semana, (getAgregados()[semana] ?? []).filter(({ nombre }) => clavePropia(nombre) !== clave));
}

// Para deshacer: vuelve a su lugar
export function reponerPropio(semana, agregado) {
    const otros = (getAgregados()[semana] ?? []).filter(({ nombre }) => nombre !== agregado.nombre);
    guardarAgregados(semana, [...otros, agregado]);
}

// Los pasillos que cambiaron de nombre (diciembre de 2026)
const PASILLOS_DE_ANTES = { "Frutos secos": "Nueces y semillas", "Frutas secas": "Pasas y frutas desecadas" };

// Los pasillos plegados de cada semana: { "AAAA-MM-DD": ["Verdulería"] }. Solo en este dispositivo
export function getPasillosPlegados() {
    const plegados = local.leerDatos("pasillosPlegados", {}, semanas, { callado: true });
    return Object.fromEntries(Object.entries(plegados)
        .filter(([, pasillos]) => Array.isArray(pasillos))
        .map(([semana, pasillos]) => [semana, pasillos.map(pasillo => PASILLOS_DE_ANTES[pasillo] ?? pasillo)]));
}

// Los de las semanas que ya pasaron se olvidan
export function guardarPasillosPlegados(plegados, actual) {
    const vigentes = Object.entries(plegados).filter(([semana, pasillos]) => semana >= actual && pasillos.length > 0);
    escribirDatos("pasillosPlegados", Object.fromEntries(vigentes), { callado: true });
}

// Cómo se ve el plan en el celular: "dia" o "semana". Solo en este dispositivo
export function getVistaPlan() {
    return local.leer("vistaPlan") === "semana" ? "semana" : "dia";
}

export function guardarVistaPlan(vista) {
    local.escribir("vistaPlan", vista, { callado: true });
}

/*-------- Últimas búsquedas --------*/

const MAXIMO_RECIENTES = 3;

// Lo último que se escribió en el buscador, primero lo más nuevo. Solo en este dispositivo
export function getBusquedasRecientes() {
    return local.leerDatos("busquedasRecientes", [], textos, { callado: true }).slice(0, MAXIMO_RECIENTES);
}

export function recordarBusqueda(texto) {
    const nueva = texto.trim().replace(/\s+/g, " ");
    if (nueva === "") return;
    const otras = getBusquedasRecientes().filter(busqueda => busqueda.toLowerCase() !== nueva.toLowerCase());
    escribirDatos("busquedasRecientes", [nueva, ...otras].slice(0, MAXIMO_RECIENTES), { callado: true });
}

export function olvidarBusquedas() {
    local.borrar("busquedasRecientes");
}

/*-------- Personas, perfil y pesos --------*/

// Para cuántas personas se cocina: solo cambia las cantidades de la lista de compras
export function getPersonas() {
    const personas = Number(local.leer("personas"));
    return Number.isInteger(personas) && personas >= 1 && personas <= MAX_PERSONAS ? personas : 1;
}

export function guardarPersonas(personas) {
    local.escribir("personas", String(personas));
}

// Perfil para el objetivo diario: { sexo, edad, altura, peso, actividad, meta, reparto }.
// `reparto: null` es el recomendado. null si todavía no se cargó
export function getPerfil() {
    return local.leerDatos("perfil", null, perfil => esPerfil(perfil) ? perfil : undefined);
}

// Con otra cosa no se puede calcular el objetivo
function esPerfil(perfil) {
    return esObjeto(perfil)
        && ["edad", "altura", "peso"].every(campo => Number.isFinite(perfil[campo]))
        && [[SEXOS, "sexo"], [ACTIVIDADES, "actividad"], [METAS, "meta"]].every(([opciones, campo]) => opciones.some(({ valor }) => valor === perfil[campo]))
        && (perfil.reparto == null || ["proteinaPorKg", "grasasPct"].every(campo => Number.isFinite(perfil.reparto[campo])));
}

export function guardarPerfil(perfil) {
    escribirDatos("perfil", perfil);
}

// true si en la bienvenida se tocó "Ahora no": no se vuelve a ofrecer
export function getPerfilOmitido() {
    return local.leer("perfilOmitido") === "true";
}

export function omitirPerfil() {
    local.escribir("perfilOmitido", "true", { callado: true });
}

// Pesos cargados en Mi progreso: [{ fecha: "AAAA-MM-DD", kg }], ordenados por fecha
export function getPesos() {
    return local.leerDatos("pesos", [], listaDe(peso => /^\d{4}-\d{2}-\d{2}$/.test(peso?.fecha) && Number.isFinite(peso.kg)));
}

export function guardarPesos(pesos) {
    escribirDatos("pesos", pesos);
}

// Alergias propias: ["lacteos", "mani"] (ver alergias.js)
export function getAlergias() {
    return ordenarAlergias(local.leerDatos("alergias", [], textos));
}

export function guardarAlergias(alergias) {
    escribirDatos("alergias", alergias);
}

// Con cuenta, lo de localStorage es una copia. Acá va el id de su dueño; null si son datos
// de antes de tener cuenta
export function getCuentaLocal() {
    return local.leer("cuentaLocal");
}

export function cambiarCuentaLocal(usuarioId) {
    local.escribir("cuentaLocal", usuarioId, { callado: true });
}

export function leerDatosLocales() {
    return {
        favoritos: getFavoritos(),
        planes: getPlanes(),
        compras: getComprasPorSemana(),
        agregados: getAgregados(),
        personas: getPersonas(),
        perfil: getPerfil(),
        perfilOmitido: getPerfilOmitido(),
        pesos: getPesos(),
        alergias: getAlergias(),
    };
}

// Quien ya la usó: tiene un plan, favoritos, pesos o su perfil
export function hayAlgoGuardado() {
    const { favoritos, planes, perfil, pesos } = leerDatosLocales();
    return perfil != null || favoritos.length > 0 || pesos.length > 0 || Object.keys(planes).length > 0;
}

export function escribirDatosLocales({ favoritos, planes, compras, agregados, personas, perfil, perfilOmitido, pesos, alergias }) {
    escribirDatos("favoritos", favoritos);
    guardarPlanes(planes);
    guardarComprasPorSemana(compras);
    escribirDatos("agregadosPorSemana", agregados);
    guardarPersonas(personas);
    guardarPesos(pesos);
    guardarAlergias(alergias);
    if (perfil == null) local.borrar("perfil");
    else guardarPerfil(perfil);
    if (perfilOmitido) omitirPerfil();
    else local.borrar("perfilOmitido");
}

// Con cambios que todavía no llegaron a la cuenta, lo último que se sabe de ella: { usuarioId, filas }, o null.
// Se compara con la copia para saber qué falta mandar (ver sincronizar.js)
export function getBaseCuenta() {
    return local.leerDatos("baseCuenta", null, dato => esObjeto(dato) ? dato : undefined, { callado: true });
}

export function anotarBaseCuenta(base) {
    if (base == null) local.borrar("baseCuenta");
    else escribirDatos("baseCuenta", base, { callado: true });
}

// El cache de recetas queda: no es personal
export function borrarDatosLocales() {
    ["favoritos", "planes", "comprasPorSemana", "agregadosPorSemana", "plan", "comprasMarcadas", "comprasOcultas", "pasillosPlegados", "vistaPlan", "busquedasRecientes", "personas", "perfil", "perfilOmitido", "pesos", "alergias", "cuentaLocal", "baseCuenta"]
        .forEach(clave => local.borrarConDanado(clave));
}
