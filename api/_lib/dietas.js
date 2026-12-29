// Filtros de Spoonacular: dieta, alergias, ingredientes que no se quieren, tiempo y tipo de comida. No gastan más cuota.

// "Pollo sin gluten" busca pollo y filtra por dieta. Como texto suelto, Spoonacular busca las palabras
// "gluten free" y puede devolver recetas que lo tienen.

const DIETAS = [
    { palabras: "vegan[oa]s?|vegan", parametro: "diet", valor: "vegan" },
    { palabras: "vegetarian[oa]s?|vegetarian", parametro: "diet", valor: "vegetarian" },
    { palabras: "(?:sin|libre de|libres de)\\s+(?:gluten|t\\.?\\s?a\\.?\\s?c\\.?\\s?c\\.?)|gluten[ -]free|(?:para\\s+)?cel[ií]ac[oa]s?", parametro: "diet", valor: "gluten free" },
    { palabras: "keto|cetog[eé]nic[oa]s?|ketogenic", parametro: "diet", valor: "ketogenic" },
    { palabras: "sin\\s+(?:lactosa|l[aá]cteos|leche)|dairy[ -]free", parametro: "intolerances", valor: "dairy" },
    { palabras: "sin\\s+huevos?|egg[ -]free", parametro: "intolerances", valor: "egg" },
    { palabras: "sin\\s+(?:man[ií]|cacahuates?|cacahuetes?)", parametro: "intolerances", valor: "peanut" },
    { palabras: "sin\\s+(?:frutos\\s+secos|nuez|nueces)", parametro: "intolerances", valor: "tree nut" },
].map(dieta => ({ ...dieta, regex: new RegExp(`(^|[^\\p{L}])(?:${dieta.palabras})(?!\\p{L})`, "giu") }));

// "Recetas veganas", "comida apta para celíacos": con la dieta aparte, estas palabras sobran
const DE_MAS = /(^|[^\p{L}])(?:recetas?|comidas?|platos?|opci[oó]n|opciones|apt[oa]s?)(?!\p{L})/giu;

// Devuelve { texto, filtros }: "pollo sin TACC" → { texto: "pollo", filtros: { diet: "gluten free" } }
export function separarDieta(busqueda) {
    const filtros = {};
    let texto = busqueda.normalize("NFC");
    for (const { regex, parametro, valor } of DIETAS) {
        const sinDieta = texto.replace(regex, "$1");
        if (sinDieta === texto) continue;
        texto = sinDieta;
        // Con coma, Spoonacular pide que cumpla todas
        filtros[parametro] = filtros[parametro] ? `${filtros[parametro]},${valor}` : valor;
    }
    if (Object.keys(filtros).length > 0) texto = texto.replace(DE_MAS, "$1").replace(/(?:^|\s)(?:para|y|e)\s*$/iu, "");
    return { texto: texto.replace(/\s+/g, " ").trim(), filtros };
}

// Lo que se elige con botones. Los valores son los de src/lib/alergias.js y src/lib/filtros.js
const ALERGIAS = {
    gluten: { intolerances: "gluten" },
    // A las sopas crema en lata, que llevan leche, Spoonacular no las cuenta como lácteos
    lacteos: { intolerances: "dairy", excludeIngredients: "cream of mushroom soup,cream of chicken soup,cream of celery soup" },
    huevo: { intolerances: "egg" },
    mani: { intolerances: "peanut" },
    "frutos-secos": { intolerances: "tree nut" },
    mariscos: { intolerances: "shellfish" },
    // "Seafood" no aclara si incluye todos los pescados: también se sacan como ingrediente
    pescado: { intolerances: "seafood", excludeIngredients: "fish" },
    soja: { intolerances: "soy" },
    sesamo: { intolerances: "sesame" },
};

const DIETAS_ELEGIDAS = { vegetariana: { diet: "vegetarian" }, vegana: { diet: "vegan" }, keto: { diet: "ketogenic" } };

const TIEMPOS = { 15: { maxReadyTime: "15" }, 30: { maxReadyTime: "30" } };

// "colacion" no se elige: es lo que se sugiere al buscar para las colaciones del plan
const COMIDAS = {
    desayuno: { type: "breakfast" },
    principal: { type: "main course" },
    postre: { type: "dessert" },
    ensalada: { type: "salad" },
    sopa: { type: "soup" },
    colacion: { type: "snack" },
};

// Los 10 de los filtros y las alergias escritas (hasta 10 por dispositivo, que se juntan al entrar a la cuenta)
const MAXIMO_INGREDIENTES = 30;
const LARGO_MAXIMO = 40;

const lista = (valor) => String(valor ?? "").split(",").map(parte => parte.trim()).filter(Boolean);

// Lee los filtros de la dirección: { filtros: [{ intolerances: "dairy" }], excluir: ["cebolla"] }. Devuelve null
// si hay algo que no conoce: una alergia que se ignora en silencio es peor que un error
export function leerFiltros({ sin, dieta, excluir, tiempo, comida }) {
    const filtros = [[sin, ALERGIAS], [dieta, DIETAS_ELEGIDAS], [tiempo, TIEMPOS], [comida, COMIDAS]]
        .flatMap(([valores, opciones]) => lista(valores).map(valor => Object.hasOwn(opciones, valor) ? opciones[valor] : undefined));
    const ingredientes = lista(excluir);
    if (filtros.includes(undefined) || ingredientes.length > MAXIMO_INGREDIENTES || ingredientes.some(({ length }) => length > LARGO_MAXIMO)) return null;
    return { filtros, excluir: ingredientes };
}

// Junta varios en uno, sin repetir. Con coma, Spoonacular pide que cumpla todos
export function juntarFiltros(filtros) {
    const juntos = {};
    for (const [parametro, valores] of filtros.flatMap(Object.entries)) {
        const todos = [...new Set([...lista(juntos[parametro]), ...lista(valores)])];
        if (todos.length > 0) juntos[parametro] = todos.join();
    }
    return juntos;
}
