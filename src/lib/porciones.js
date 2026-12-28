// Aviso de la receta cuando rinde para otra cantidad de personas que la lista de compras

const FRACCIONES = { 2: "usá la mitad", 3: "usá un tercio", 4: "usá un cuarto" };
const VECES = { 2: "usá el doble", 3: "usá el triple" };

// Qué hacer con las cantidades de la receta, o "" si no da una cuenta redonda
function proporcion(porciones, personas) {
    const partes = porciones / personas;
    const veces = personas / porciones;
    if (Number.isInteger(partes)) return FRACCIONES[partes] ?? `dividilas por ${partes}`;
    if (Number.isInteger(veces)) return VECES[veces] ?? `multiplicalas por ${veces}`;
    return "";
}

// { rinde, lista } con las dos frases, o null si no hace falta avisar. `personas` es para cuántas
// se compra, o null si la receta no está en el plan
export function avisoPorciones(porciones, personas) {
    if (!(porciones > 0) || personas == null || porciones === personas) return null;
    const cuenta = proporcion(porciones, personas);
    return {
        rinde: `Estas cantidades son para ${porciones} ${porciones === 1 ? "porción" : "porciones"}.`,
        lista: `Tu lista de compras está calculada para ${personas}${cuenta && `: ${cuenta}`}.`,
    };
}
