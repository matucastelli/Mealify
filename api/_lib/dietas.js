// "Pollo sin gluten" busca pollo y filtra por dieta. Como texto suelto, Spoonacular busca las palabras
// "gluten free" y puede devolver recetas que lo tienen. El filtro no gasta más cuota.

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
