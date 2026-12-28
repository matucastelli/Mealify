// Comprueba qué se le pide a Spoonacular en cada búsqueda, sin red. Uso: node scripts/probar-busqueda.mjs
import assert from "node:assert/strict";
import axios from "axios";

process.env.SPOONACULAR_KEY = "clave-de-prueba";
delete process.env.DEEPL_KEY;
// Como en producción: sin leer ni escribir mocks
process.env.VERCEL_ENV = "production";

const { separarDieta } = await import("../api/_lib/dietas.js");
const { default: buscar } = await import("../api/buscar.js");

let fallas = 0;
async function caso(nombre, prueba) {
    try {
        await prueba();
        console.log(`ok    ${nombre}`);
    } catch (error) {
        fallas++;
        console.log(`FALLA ${nombre}\n      ${error.message.split("\n").join("\n      ")}`);
    }
}

await caso("la dieta sale del texto", () => {
    for (const [busqueda, texto, filtros] of [
        ["Vegano", "", { diet: "vegan" }],
        ["pollo", "pollo", {}],
        ["Hamburguesa vegana", "Hamburguesa", { diet: "vegan" }],
        ["recetas vegetarianas", "", { diet: "vegetarian" }],
        ["pollo sin TACC", "pollo", { diet: "gluten free" }],
        ["pan sin T.A.C.C.", "pan", { diet: "gluten free" }],
        ["torta sin gluten", "torta", { diet: "gluten free" }],
        ["comida apta para celíacos", "", { diet: "gluten free" }],
        ["pastas para celiacos", "pastas", { diet: "gluten free" }],
        ["vegano sin tacc", "", { diet: "vegan,gluten free" }],
        ["torta sin huevo y sin lactosa", "torta", { intolerances: "dairy,egg" }],
        ["galletitas sin maní", "galletitas", { intolerances: "peanut" }],
        ["postre vegano sin nueces", "postre", { diet: "vegan", intolerances: "tree nut" }],
        ["keto", "", { diet: "ketogenic" }],
        // No son dietas
        ["comida china", "comida china", {}],
        ["tortilla sin cebolla", "tortilla sin cebolla", {}],
        ["sin tacchino", "sin tacchino", {}],
        ["", "", {}],
    ]) assert.deepEqual(separarDieta(busqueda), { texto, filtros }, busqueda);
});

async function pedido(query) {
    let direccion;
    axios.defaults.adapter = async config => {
        direccion = new URL(config.url);
        return { status: 200, statusText: "OK", headers: {}, config, data: { totalResults: 1, results: [{ id: 1, title: "Rice", cookingMinutes: 20, vegan: true, readyInMinutes: 45 }] } };
    };
    const respuesta = { setHeader() {}, status(codigo) { this.codigo = codigo; return this; }, json(datos) { this.datos = datos; return this; } };
    await buscar({ query }, respuesta);
    return { parametros: Object.fromEntries(direccion.searchParams), ...respuesta };
}

await caso("el filtro llega a Spoonacular, y la búsqueda traducida también", async () => {
    const { parametros, codigo, datos } = await pedido({ query: "arroz vegano", desde: "10" });
    assert.equal(codigo, 200);
    assert.deepEqual(parametros, { query: "rice", diet: "vegan", number: "10", offset: "10", addRecipeNutrition: "true", apiKey: "clave-de-prueba" });
    assert.equal(datos.results[0].cookingMinutes, 20);
});

await caso("solo la dieta va sin texto, y sin dieta no hay filtros", async () => {
    assert.deepEqual(Object.keys((await pedido({ query: "Vegano" })).parametros), ["diet", "number", "offset", "addRecipeNutrition", "apiKey"]);
    assert.equal((await pedido({ query: "Pollo" })).parametros.query, "chicken");
    assert.equal((await pedido({ query: "Pollo" })).parametros.diet, undefined);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} caso(s) con fallas`);
process.exit(fallas === 0 ? 0 : 1);
