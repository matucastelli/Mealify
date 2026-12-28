import { claveIngrediente, nombreIngrediente, seCompra } from "./ingredientes.js";
import { aBase, calcularCompra } from "./paquetes.js";
import { PASILLOS, traducir } from "./traducciones.js";

const SIN_PASILLO = "Otros";

// Junta los ingredientes de todas las recetas del plan: una fila por ingrediente,
// con el total sumado en g, ml o unidades y el paquete a comprar.
// De cada receta se cuenta una porción por persona, por cada vez que aparece en el plan.
export function armarListaCompras(recetas, ocultas, { veces = new Map(), personas = 1 } = {}) {
    const ingredientes = new Map();

    recetas.filter(Boolean).forEach(receta => {
        const vecesReceta = veces.get(String(receta.id)) ?? 1;
        const porciones = vecesReceta * personas / (receta.servings || 1);
        const titulo = vecesReceta > 1 ? `${receta.title} ×${vecesReceta}` : receta.title;

        receta.extendedIngredients?.forEach(ingrediente => {
            // La clave sale del nombre en inglés (así se guardan marcados y ocultos); se muestra en español
            const nombre = (ingrediente.name || ingrediente.original || "").trim();
            if (!nombre) return;
            const clave = claveIngrediente(nombre, ingrediente.originalName);
            if (!seCompra(clave)) return;

            if (!ingredientes.has(clave)) {
                const pasillo = (ingrediente.aisle || "").split(";")[0].trim();
                ingredientes.set(clave, {
                    clave,
                    nombre: nombreIngrediente(clave, ingrediente.nombreEs),
                    pasillo: !pasillo || pasillo === "?" ? SIN_PASILLO : traducir(PASILLOS, pasillo),
                    esEspecia: pasillo === "Spices and Seasonings",
                    totales: { g: 0, ml: 0, u: 0 },
                    recetas: new Set(),
                });
            }

            const actual = ingredientes.get(clave);
            const cantidad = aBase(ingrediente);
            if (cantidad) actual.totales[cantidad.tipo] += cantidad.valor * porciones;
            if (receta.title) actual.recetas.add(titulo);
        });
    });

    return [...ingredientes.values()]
        .filter(i => !ocultas.includes(i.clave))
        .map(i => ({ ...i, totales: redondearTotales(i.totales) }))
        // La tabla de paquetes busca palabras en inglés: se le pasa la clave, no el nombre traducido
        .map(i => ({ ...i, recetas: [...i.recetas], ...calcularCompra({ ...i, nombre: i.clave }) }))
        .sort((a, b) => compararPasillos(a.pasillo, b.pasillo) || a.nombre.localeCompare(b.nombre, "es"));
}

// Al dividir por porciones quedan restos como 1,0000000002, que harían comprar una unidad de más
function redondearTotales(totales) {
    return Object.fromEntries(Object.entries(totales).map(([tipo, valor]) => [tipo, Math.round(valor * 1e6) / 1e6]));
}

// Al cambiar para cuántas personas se cocina, lo ya comprado puede no alcanzar. `estados` es un Map
// de clave → "marcada" u "oculta"; `compradoPara`, uno de clave → { personas, estado } con lo que se
// sabe de antes, y `comprarPara(n)` da un Map de clave → lo que hay que comprar para n personas.
// Devuelve el `compradoPara` nuevo, las claves que `faltan` y las que `alcanzan` otra vez
export function revisarComprados({ estados, compradoPara, personas, nuevas, comprarPara }) {
    const revisado = new Map(compradoPara);
    estados.forEach((estado, clave) => {
        revisado.set(clave, { personas: revisado.get(clave)?.personas ?? personas, estado });
    });
    const calculadas = new Map();
    const comprar = (clave, cantidad) => {
        if (!calculadas.has(cantidad)) calculadas.set(cantidad, comprarPara(cantidad));
        return calculadas.get(cantidad).get(clave);
    };
    const faltan = [];
    const alcanzan = [];
    revisado.forEach(({ personas: compradas }, clave) => {
        const alcanza = nuevas <= compradas || comprar(clave, compradas) === comprar(clave, nuevas);
        if (estados.has(clave) && !alcanza) faltan.push(clave);
        if (!estados.has(clave) && alcanza) alcanzan.push(clave);
    });
    return { compradoPara: revisado, faltan, alcanzan };
}

function compararPasillos(a, b) {
    if (a === b) return 0;
    if (a === SIN_PASILLO) return 1;
    if (b === SIN_PASILLO) return -1;
    return a.localeCompare(b, "es");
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

// Cuántas veces aparece cada receta en la semana: Map de id → veces
export function vecesEnElPlan(plan) {
    const veces = new Map();
    Object.values(plan).forEach(dia => {
        Object.values(dia).forEach(franja => franja.forEach(id => veces.set(id, (veces.get(id) ?? 0) + 1)));
    });
    return veces;
}
