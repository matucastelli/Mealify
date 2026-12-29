// Comprueba qué se le pide a Spoonacular en cada búsqueda, sin red. Uso: node scripts/probar-busqueda.mjs
import assert from "node:assert/strict";
import axios from "axios";

process.env.SPOONACULAR_KEY = "clave-de-prueba";
delete process.env.DEEPL_KEY;
// Como en producción: sin leer ni escribir mocks
process.env.VERCEL_ENV = "production";

const { alternarAlergia, ALERGIAS, limpiarIngrediente, MAXIMO_OTRAS, nombrarAlergias, ordenarAlergias, sinAlergias, sumarEscritas } = await import("../src/lib/alergias.js");
const { agregarIngrediente, COMIDAS, conAlergias, conSugerencia, DIETAS, filtrosElegidos, MAXIMO_INGREDIENTES, parametrosDeFiltros, repartirAlergias, SIN_FILTROS, TIEMPOS } = await import("../src/lib/filtros.js");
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
    let direccion = null;
    axios.defaults.adapter = async config => {
        direccion = new URL(config.url);
        return { status: 200, statusText: "OK", headers: {}, config, data: { totalResults: 1, results: [{ id: 1, title: "Rice", cookingMinutes: 20, vegan: true, readyInMinutes: 45 }] } };
    };
    const respuesta = { setHeader() {}, status(codigo) { this.codigo = codigo; return this; }, json(datos) { this.datos = datos; return this; } };
    await buscar({ query }, respuesta);
    return { parametros: direccion && Object.fromEntries(direccion.searchParams), ...respuesta };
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

// Como lo arma la app: { ...filtros } y las alergias propias
const pedirCon = (query, filtros, propias = []) => pedido({ query, desde: "0", ...Object.fromEntries(new URLSearchParams(parametrosDeFiltros({ ...SIN_FILTROS, ...filtros }, propias))) });

await caso("cada alergia y cada dieta de los botones llega a Spoonacular", async () => {
    const esperadas = { gluten: "gluten", lacteos: "dairy", huevo: "egg", mani: "peanut", "frutos-secos": "tree nut", mariscos: "shellfish", pescado: "seafood", soja: "soy", sesamo: "sesame" };
    assert.deepEqual(ALERGIAS.map(alergia => alergia.valor), Object.keys(esperadas));
    for (const [valor, ingles] of Object.entries(esperadas)) assert.equal((await pedirCon("pollo", {}, [valor])).parametros.intolerances, ingles);
    assert.equal((await pedirCon("pollo", {}, ["pescado"])).parametros.excludeIngredients, "fish");
    assert.match((await pedirCon("pollo", {}, ["lacteos"])).parametros.excludeIngredients, /cream of mushroom soup/);
    const dietas = [];
    for (const { valor } of DIETAS) dietas.push((await pedirCon("", { dieta: valor })).parametros.diet);
    assert.deepEqual(dietas, ["vegetarian", "vegan", "ketogenic"]);
});

await caso("todos los filtros juntos, con los del texto y sin repetir", async () => {
    const { parametros } = await pedirCon("pollo sin huevo", { dieta: "keto", ingredientes: ["cebolla", "ajo"] }, ["mani", "huevo", "pescado"]);
    assert.deepEqual(parametros, {
        query: "chicken", intolerances: "egg,peanut,seafood", diet: "ketogenic", excludeIngredients: "fish,garlic,onion",
        number: "10", offset: "0", addRecipeNutrition: "true", apiKey: "clave-de-prueba",
    });
});

await caso("tiempo y tipo de comida, solos y con lo demás", async () => {
    for (const minutos of TIEMPOS) assert.equal((await pedirCon("pollo", { tiempo: minutos })).parametros.maxReadyTime, String(minutos));
    const tipos = [];
    for (const { valor } of COMIDAS) tipos.push((await pedirCon("", { comida: valor })).parametros.type);
    assert.deepEqual(tipos, ["breakfast", "main course", "dessert", "salad", "soup"]);
    const filtros = { ...SIN_FILTROS, tiempo: 30, comida: "sopa", dieta: "vegana" };
    const { parametros } = await pedirCon("arroz", filtros, ["mani"]);
    assert.deepEqual([parametros.query, parametros.intolerances, parametros.diet, parametros.maxReadyTime, parametros.type], ["rice", "peanut", "vegan", "30", "soup"]);
    assert.deepEqual(filtrosElegidos(filtros, []).map(({ texto }) => texto), ["Hasta 30 min", "Sopa", "Vegana"]);
    assert.deepEqual(filtrosElegidos(filtros, [])[0].sinEsto, { ...filtros, tiempo: null });
});

await caso("al elegir para una comida del plan se sugiere de ese tipo", async () => {
    const tipos = [];
    for (const franja of ["desayuno", "almuerzo", "merienda", "cena", "colaciones"]) tipos.push((await pedirCon("", conSugerencia(SIN_FILTROS, franja))).parametros.type);
    assert.deepEqual(tipos, ["breakfast", "main course", "dessert", "main course", "snack"]);
    // La que se eligió en los filtros manda
    assert.equal(conSugerencia({ ...SIN_FILTROS, comida: "sopa" }, "cena").comida, "sopa");
});

await caso("un filtro que no se puede aplicar da error: nunca se ignora", async () => {
    for (const query of [{ sin: "kiwi" }, { sin: "mani,constructor" }, { dieta: "paleo" }, { tiempo: "20" }, { tiempo: "constructor" }, { comida: "breakfast" }, { excluir: "x".repeat(41) }, { excluir: Array(31).fill("ajo").join() }, { sin: "otra:kiwi" }]) {
        const { codigo, parametros } = await pedido({ query: "pollo", ...query });
        assert.deepEqual([codigo, parametros], [400, null], JSON.stringify(query));
    }
    // Sin traducción no se sacaría nada
    const error = console.error;
    console.error = () => {};
    const { codigo, parametros } = await pedirCon("pollo", { ingredientes: ["cúrcuma"] });
    console.error = error;
    assert.deepEqual([codigo, parametros], [500, null]);
});

await caso("alergias propias y las de otra persona", () => {
    const propias = ["lacteos", "mani"];
    assert.deepEqual(repartirAlergias(SIN_FILTROS, propias), { aplicadas: propias, propias, ignoradas: [], sumadas: [] });
    const paraOtro = conAlergias(SIN_FILTROS, ["mani", "gluten"], propias);
    assert.deepEqual(repartirAlergias(paraOtro, propias), { aplicadas: ["gluten", "mani"], propias: ["mani"], ignoradas: ["lacteos"], sumadas: ["gluten"] });
    // Las propias no cuentan como filtro elegido, y al volver a ellas se siguen las de Mi progreso
    const [gluten, ...otros] = filtrosElegidos(paraOtro, propias);
    assert.deepEqual([gluten.texto, otros], ["Sin gluten (TACC)", []]);
    assert.deepEqual(gluten.sinEsto.alergias, ["mani"]);
    assert.equal(conAlergias(paraOtro, ["mani", "lacteos"], propias).alergias, null);
    assert.equal(parametrosDeFiltros(SIN_FILTROS, []), "");
});

await caso("ingredientes escritos de cualquier forma", () => {
    for (const [escrito, limpio] of [["  Sin Cebolla ", "cebolla"], ["queso,  crema", "queso crema"], ["Ají", "ají"], [" ,, ", ""], ["12", ""], ["sin", "sin"], ["a".repeat(60), "a".repeat(40)]]) assert.equal(limpiarIngrediente(escrito), limpio);
    const lista = ["ajo"];
    assert.equal(agregarIngrediente(lista, "AJO"), lista);
    const llena = Array.from({ length: MAXIMO_INGREDIENTES }, (_, i) => `uno ${i}`);
    assert.equal(agregarIngrediente(llena, "ajo"), llena);
    assert.deepEqual(agregarIngrediente(lista, "cebolla, sin Apio y ajo"), ["ajo", "cebolla", "apio"]);
    // El orden en que se cargan no cambia la dirección
    const con = ingredientes => parametrosDeFiltros({ ...SIN_FILTROS, ingredientes }, []);
    assert.equal(con(["cebolla", "ajo"]), con(["ajo", "cebolla"]));
});

await caso("otras alergias: las que se escriben", async () => {
    const sumar = (alergias, texto) => sumarEscritas(alergias, texto).alergias;
    assert.deepEqual(sumar(["mani"], " Kiwi "), ["mani", "otra:kiwi"]);
    assert.deepEqual(sumar([], "kiwi, Durazno y ají molido"), ["otra:ají molido", "otra:durazno", "otra:kiwi"]);
    // Las que ya están en la lista se marcan ahí
    for (const [escrita, valor] of [["maní", "mani"], ["LECHE", "lacteos"], ["TACC", "gluten"], ["Frutos secos", "frutos-secos"], ["sésamo", "sesamo"]]) assert.deepEqual(sumar([], escrita), [valor]);
    assert.deepEqual(sumarEscritas(["otra:kiwi"], "KIWI"), { alergias: ["otra:kiwi"], escritas: ["otra:kiwi"], nuevas: [], completo: false });
    for (const nada of ["", " , ", "12"]) assert.deepEqual(sumarEscritas(["mani"], nada), { alergias: ["mani"], escritas: [], nuevas: [], completo: false });
    // Si no entran todas no se suma ninguna, pero las de la lista siempre entran
    const llena = Array.from({ length: MAXIMO_OTRAS }, (_, i) => `otra:uno ${i}`);
    assert.deepEqual([sumarEscritas(llena, "kiwi").completo, sumar(llena, "kiwi"), sumar(llena, "maní")], [true, llena, ["mani", ...llena]]);
    assert.deepEqual(ordenarAlergias(["otra:kiwi", "rara", null, "otra:", "otra:a,b", "mani", "otra:kiwi"]), ["mani", "otra:kiwi"]);
    assert.deepEqual(alternarAlergia(["mani", "otra:kiwi"], "otra:kiwi"), ["mani"]);
    assert.deepEqual([nombrarAlergias(["otra:kiwi", "mani"]), sinAlergias(["mani", "otra:kiwi"])], ["maní y kiwi", "Sin maní ni kiwi"]);

    // Viajan con los ingredientes que no se quieren, sin repetir
    const propias = ["mani", "otra:apio"];
    const { parametros } = await pedirCon("pollo", { ingredientes: ["cebolla", "apio"] }, propias);
    assert.deepEqual([parametros.intolerances, parametros.excludeIngredients], ["peanut", "celery,onion"]);
    assert.equal((await pedirCon("", {}, ["otra:apio"])).parametros.excludeIngredients, "celery");
    // Apagada para cocinarle a otra persona, no se saca y se avisa
    const paraOtro = conAlergias(SIN_FILTROS, ["mani"], propias);
    assert.deepEqual([repartirAlergias(paraOtro, propias).ignoradas, parametrosDeFiltros(paraOtro, propias)], [["otra:apio"], "sin=mani"]);
    assert.deepEqual(filtrosElegidos({ ...SIN_FILTROS, alergias: ["otra:apio"] }, []).map(({ texto }) => texto), ["Sin apio"]);
    // Ninguna combinación posible da error
    assert.equal((await pedirCon("pollo", { ingredientes: Array(MAXIMO_INGREDIENTES).fill("ajo") }, Array.from({ length: 2 * MAXIMO_OTRAS }, (_, i) => `otra:${i % 2 ? "ajo" : "apio"}${" y".repeat(i >> 1)}`))).codigo, 200);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} caso(s) con fallas`);
process.exit(fallas === 0 ? 0 : 1);
