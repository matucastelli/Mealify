import { conMayuscula, enumerar } from "./textos.js";

// Alergias e intolerancias que se pueden marcar. El `valor` se guarda en la cuenta (supabase/migraciones/
// 003_alergias.sql) y viaja a /api/buscar (api/_lib/dietas.js): si se suma una, va en los tres lugares
export const ALERGIAS = [
    { valor: "gluten", nombre: "Gluten (TACC)", enFrase: "gluten" },
    { valor: "lacteos", nombre: "Lácteos", enFrase: "lácteos" },
    { valor: "huevo", nombre: "Huevo", enFrase: "huevo" },
    { valor: "mani", nombre: "Maní", enFrase: "maní" },
    { valor: "frutos-secos", nombre: "Frutos secos", enFrase: "frutos secos" },
    { valor: "mariscos", nombre: "Mariscos", enFrase: "mariscos" },
    { valor: "pescado", nombre: "Pescado", enFrase: "pescado" },
    { valor: "soja", nombre: "Soja", enFrase: "soja" },
    { valor: "sesamo", nombre: "Sésamo", enFrase: "sésamo" },
];

const VALORES = ALERGIAS.map(alergia => alergia.valor);

// Las que no están en la lista se escriben y se guardan como "otra:kiwi". Se sacan como ingrediente. El largo
// y el máximo también están en api/_lib/dietas.js y en supabase/migraciones/004_otras_alergias.sql
const OTRA = "otra:";
export const MAXIMO_OTRAS = 10;
export const LARGO_INGREDIENTE = 40;

export const esOtra = (valor) => typeof valor === "string" && valor.startsWith(OTRA);
export const textoDeOtra = (valor) => valor.slice(OTRA.length);
const esOtraValida = (valor) => esOtra(valor) && textoDeOtra(valor) !== "" && textoDeOtra(valor).length <= LARGO_INGREDIENTE && !valor.includes(",");

// Otras formas de escribir las de la lista
const OTROS_NOMBRES = {
    tacc: "gluten", celiaquia: "gluten", lacteo: "lacteos", leche: "lacteos", lactosa: "lacteos", huevos: "huevo",
    cacahuate: "mani", cacahuete: "mani", "fruto seco": "frutos-secos", marisco: "mariscos", pescados: "pescado", soya: "soja", ajonjoli: "sesamo",
};
const sinTildes = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const CONOCIDAS = new Map([...ALERGIAS.map(({ valor, enFrase }) => [sinTildes(enFrase), valor]), ...Object.entries(OTROS_NOMBRES)]);

// Sin repetidas y siempre en el mismo orden: así dos listas iguales se comparan y se piden igual
export function ordenarAlergias(valores) {
    return [...VALORES.filter(valor => valores.includes(valor)), ...[...new Set(valores.filter(esOtraValida))].sort()];
}

export function alternarAlergia(valores, valor) {
    return ordenarAlergias(valores.includes(valor) ? valores.filter(otra => otra !== valor) : [...valores, valor]);
}

// "  Sin Cebolla " → "cebolla". Sin letras no hay ingrediente
export function limpiarIngrediente(texto) {
    const limpio = texto.toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ").trim().replace(/^sin /, "").slice(0, LARGO_INGREDIENTE).trim();
    return /\p{L}/u.test(limpio) ? limpio : "";
}

// "kiwi, durazno y ajo" son tres. Juntos serían un ingrediente que no existe, y no se sacaría ninguno
export const separarIngredientes = (texto) => texto.split(/[,;/\n]|\s+[ye]\s+/i).map(limpiarIngrediente).filter(Boolean);

// Suma lo que se escribió. "Leche" marca Lácteos, que saca más que ese ingrediente. Devuelve { alergias, escritas,
// nuevas, completo }; si no entran todas (completo), no se suma ninguna
export function sumarEscritas(alergias, texto) {
    const escritas = ordenarAlergias(separarIngredientes(texto).map(ingrediente => CONOCIDAS.get(sinTildes(ingrediente)) ?? OTRA + ingrediente));
    const nuevas = escritas.filter(valor => !alergias.includes(valor));
    const juntas = ordenarAlergias([...alergias, ...nuevas]);
    const completo = nuevas.some(esOtra) && juntas.filter(esOtra).length > MAXIMO_OTRAS;
    return { alergias: completo ? alergias : juntas, escritas, nuevas, completo };
}

const alergiaDe = (valor) => ALERGIAS.find(alergia => alergia.valor === valor);

export const nombreAlergia = (valor) => alergiaDe(valor)?.nombre ?? conMayuscula(textoDeOtra(valor));

const enFrase = (valores) => ordenarAlergias(valores).map(valor => alergiaDe(valor)?.enFrase ?? textoDeOtra(valor));

// "lácteos y maní"
export const nombrarAlergias = (valores) => enumerar(enFrase(valores));

// "Sin lácteos ni maní"
export const sinAlergias = (valores) => `Sin ${enumerar(enFrase(valores), "ni")}`;
