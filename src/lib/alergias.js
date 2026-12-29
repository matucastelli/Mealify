import { enumerar } from "./textos.js";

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

// Sin repetidas y siempre en el mismo orden: así dos listas iguales se comparan y se piden igual
export function ordenarAlergias(valores) {
    return VALORES.filter(valor => valores.includes(valor));
}

export function alternarAlergia(valores, valor) {
    return ordenarAlergias(valores.includes(valor) ? valores.filter(otra => otra !== valor) : [...valores, valor]);
}

const enFrase = (valores) => ALERGIAS.filter(alergia => valores.includes(alergia.valor)).map(alergia => alergia.enFrase);

// "lácteos y maní"
export const nombrarAlergias = (valores) => enumerar(enFrase(valores));

// "Sin lácteos ni maní"
export const sinAlergias = (valores) => `Sin ${enumerar(enFrase(valores), "ni")}`;
