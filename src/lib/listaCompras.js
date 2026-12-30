import { claveIngrediente, esDeDespensa, esEspeciaConocida, nombreIngrediente, seCompra } from "./ingredientes.js";
import { aBase, calcularCompra } from "./paquetes.js";
import { porcionesACocinar } from "./porciones.js";
import { rangoDeSemana } from "./semana.js";
import { esSimple } from "./simples.js";
import { clavePropia } from "./storage.js";
import { PASILLOS, traducir } from "./traducciones.js";

const SIN_PASILLO = "Otros";
// Lo agregado a mano, al final de la lista
export const PASILLO_PROPIO = "Lo tuyo";
const PASILLO_ESPECIAS = "Spices and Seasonings";

// Junta los ingredientes de todas las recetas del plan: una fila por ingrediente,
// con el total sumado en g, ml o unidades y el paquete a comprar.
// De cada receta se cuentan las porciones a cocinar en cada comida (ver porcionesEnElPlan).
export function armarListaCompras(recetas, ocultas, { enElPlan = new Map(), personas = 1 } = {}) {
    const ingredientes = new Map();

    recetas.filter(Boolean).forEach(receta => {
        const comidas = enElPlan.get(String(receta.id)) ?? [1];
        const porciones = comidas.reduce((suma, propias) => suma + porcionesACocinar(propias, personas, receta.macros?.calorias), 0);
        const recetasEnteras = porciones / (receta.servings || 1);
        const titulo = comidas.length > 1 ? `${receta.title} ×${comidas.length}` : receta.title;

        receta.extendedIngredients?.forEach(ingrediente => {
            // La clave sale del nombre en inglés (así se guardan marcados y ocultos); se muestra en español
            const nombre = (ingrediente.name || ingrediente.original || "").trim();
            if (!nombre) return;
            const clave = claveIngrediente(nombre, ingrediente.originalName);
            if (!seCompra(clave)) return;

            if (!ingredientes.has(clave)) {
                const pasillo = esEspeciaConocida(clave) ? PASILLO_ESPECIAS : (ingrediente.aisle || "").split(";")[0].trim();
                ingredientes.set(clave, {
                    clave,
                    nombre: nombreIngrediente(clave, ingrediente.nombreEs),
                    pasillo: !pasillo || pasillo === "?" ? SIN_PASILLO : traducir(PASILLOS, pasillo),
                    pasilloIngles: pasillo,
                    esEspecia: pasillo === PASILLO_ESPECIAS,
                    totales: { g: 0, ml: 0, u: 0 },
                    recetas: new Set(),
                });
            }

            const actual = ingredientes.get(clave);
            const cantidad = aBase(ingrediente);
            if (cantidad) actual.totales[cantidad.tipo] += cantidad.valor * recetasEnteras;
            if (receta.title) actual.recetas.add(titulo);
        });
    });

    return [...ingredientes.values()]
        .filter(i => !ocultas.includes(i.clave))
        .map(i => ({ ...i, totales: redondearTotales(i.totales) }))
        // La tabla de paquetes busca palabras en inglés: se le pasa la clave, no el nombre traducido
        .map(i => ({ ...i, recetas: [...i.recetas], esDespensa: esDeDespensa(i.clave, i), ...calcularCompra({ ...i, nombre: i.clave, pasillo: i.pasilloIngles }) }))
        .sort((a, b) => compararPasillos(a.pasillo, b.pasillo) || a.nombre.localeCompare(b.nombre, "es"));
}

// Al dividir por porciones quedan restos como 1,0000000002, que harían comprar una unidad de más
function redondearTotales(totales) {
    return Object.fromEntries(Object.entries(totales).map(([tipo, valor]) => [tipo, Math.round(valor * 1e6) / 1e6]));
}

// Al cambiar las personas, las porciones o las recetas, lo ya comprado puede no alcanzar. `ingredientes` es la lista
// completa de la semana y `comprado`, un Map de clave → { totales, comprar, estado } con cuánto se
// compró de cada cosa. Lo tildado que no está ahí se anota con lo que hace falta ahora.
// Devuelve el `comprado` nuevo (el mismo si no cambió), las claves que `faltan` y las que `alcanzan` otra vez
export function revisarComprados({ ingredientes, marcadas, ocultas, comprado }) {
    const revisado = new Map(comprado);
    const faltan = [];
    const alcanzan = [];
    let cambio = false;
    ingredientes.forEach(({ clave, totales, comprar }) => {
        const estado = ocultas.includes(clave) ? "oculta" : marcadas.includes(clave) ? "marcada" : null;
        const antes = revisado.get(clave);
        if (antes == null) {
            if (estado == null) return;
            revisado.set(clave, { totales, comprar, estado });
            cambio = true;
            return;
        }
        if (estado != null && estado !== antes.estado) {
            revisado.set(clave, { ...antes, estado });
            cambio = true;
        }
        const alcanza = comprar === antes.comprar || Object.keys(totales).every(tipo => totales[tipo] <= antes.totales[tipo]);
        if (estado != null && !alcanza) faltan.push(clave);
        if (estado == null && alcanza) alcanzan.push(clave);
    });
    return { comprado: cambio ? revisado : comprado, faltan, alcanzan };
}

// En el orden de PASILLOS. Después, los que no conocemos, y al final "Otros"
const RECORRIDO = Object.values(PASILLOS);
const lugarDe = (pasillo) => pasillo === SIN_PASILLO ? Infinity : RECORRIDO.includes(pasillo) ? RECORRIDO.indexOf(pasillo) : RECORRIDO.length;

export function compararPasillos(a, b) {
    if (a === b) return 0;
    return lugarDe(a) < lugarDe(b) ? -1 : lugarDe(a) > lugarDe(b) ? 1 : a.localeCompare(b, "es");
}

// La lista ya viene ordenada por pasillo: [{ pasillo, ingredientes }]
export function agruparPorPasillo(ingredientes) {
    const grupos = [];
    ingredientes.forEach(ingrediente => {
        const ultimo = grupos[grupos.length - 1];
        if (ultimo?.pasillo === ingrediente.pasillo) ultimo.ingredientes.push(ingrediente);
        else grupos.push({ pasillo: ingrediente.pasillo, ingredientes: [ingrediente] });
    });
    return grupos;
}

// Lo que se da por hecho que hay en casa y no se cuenta en la lista: aceite, sal, especias. Si se marcó que
// falta, se compró o se limpió, va con lo demás
export function separarDespensa(ingredientes, { marcadas, ocultas, faltan }) {
    const enCasa = ({ clave, esDespensa }) => esDespensa && ![marcadas, ocultas, faltan].some(claves => claves.includes(clave));
    const PRIMERO = ["oil", "salt", "pepper"];
    const lugar = ({ clave }) => PRIMERO.includes(clave) ? PRIMERO.indexOf(clave) : PRIMERO.length;
    return {
        despensa: ingredientes.filter(enCasa).sort((a, b) => lugar(a) - lugar(b)),
        paraComprar: ingredientes.filter(ingrediente => !enCasa(ingrediente)),
    };
}

// Cuántas cosas tiene la lista y cuántas falta comprar, sin lo que se da por hecho que hay en casa
export function contarCompras(ingredientes, { marcadas, ocultas, faltan }) {
    const { paraComprar } = separarDespensa(ingredientes, { marcadas, ocultas, faltan });
    return { total: paraComprar.length, faltan: paraComprar.filter(({ clave }) => !marcadas.includes(clave) && !ocultas.includes(clave)).length };
}

// Suma lo agregado a mano (`propios`, ver getAgregados) a la lista de las recetas: se tilda, se cuenta y se limpia igual
export function sumarPropios({ ingredientes, marcadas, ocultas }, propios) {
    const con = (estado) => propios.filter(propio => propio.estado === estado).map(({ nombre }) => clavePropia(nombre));
    return {
        ingredientes: [...ingredientes, ...propios.map(({ nombre }) => ({ clave: clavePropia(nombre), nombre, pasillo: PASILLO_PROPIO, recetas: [], esPropio: true }))],
        marcadas: [...marcadas, ...con("marcada")],
        ocultas: [...ocultas, ...con("oculta")],
    };
}

// El mensaje de "Compartir": lo que falta comprar, por pasillo, con lo agregado a mano primero. Con las cantidades y sin
// las recetas, para que sea corto. `aviso`: si falta alguna receta, quien lo recibe también tiene que saberlo
export function textoParaCompartir(semana, pendientes, aviso = "") {
    const grupos = agruparPorPasillo(pendientes);
    const ordenados = [...grupos.filter(({ pasillo }) => pasillo === PASILLO_PROPIO), ...grupos.filter(({ pasillo }) => pasillo !== PASILLO_PROPIO)];
    const renglon = ({ nombre, comprar }) => `- ${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}${comprar ? `: ${comprar}` : ""}`;
    return [`Compras · ${rangoDeSemana(semana)}`, ...ordenados.map(({ pasillo, ingredientes }) => [pasillo, ...ingredientes.map(renglon)].join("\n")), aviso].filter(Boolean).join("\n\n");
}

// Las porciones de cada receta en cada comida de la semana en que aparece: Map de id → [1, 2]
export function porcionesEnElPlan(plan) {
    const enElPlan = new Map();
    Object.values(plan).flatMap(dia => Object.values(dia).flat()).filter(({ id }) => !esSimple(id)).forEach(({ id, porciones }) => {
        enElPlan.set(id, [...(enElPlan.get(id) ?? []), porciones]);
    });
    return enElPlan;
}
