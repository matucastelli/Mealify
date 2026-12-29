// Comprueba cómo se adaptan los textos de las recetas (medidas, palabras y voseo).
// Uso: node scripts/probar-textos.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { adaptarIngrediente, adaptarPaso, adaptarReceta, adaptarTexto, citaIngredientesPorNumero, minutosDeReceta } from "../src/lib/textoReceta.js";

let fallas = 0;
function caso(nombre, prueba) {
    try {
        prueba();
        console.log(`ok    ${nombre}`);
    } catch (error) {
        fallas++;
        console.log(`FALLA ${nombre}\n      ${error.message.split("\n").join("\n      ")}`);
    }
}

const comprobar = (adaptar, pares) => pares.forEach(([antes, despues]) => assert.equal(adaptar(antes), despues));

caso("onzas, libras y pulgadas pasan a gramos, kilos y centímetros", () => comprobar(adaptarTexto, [
    ["6 a 8 onzas de pasta", "170 a 230 g de pasta"],
    ["3 libras de pollo", "1,4 kg de pollo"],
    ["2 1/2 libras de papas", "1,1 kg de papas"],
    ["2½ libras de papas", "1,1 kg de papas"],
    ["1/2 libra de queso", "230 g de queso"],
    ["1 a 3 libras de carne", "0,5 a 1,4 kg de carne"],
    ["1 lata de 15 onzas de garbanzos", "1 lata de 430 g de garbanzos"],
    ["8 onzas líquidas de leche", "240 ml de leche"],
    ["cubos de 1\"", "cubos de 2,5 cm"],
    ["un molde de 9 pulgadas", "un molde de 23 cm"],
]));

caso("si ya venía la medida métrica, queda esa", () => comprobar(adaptarTexto, [
    ["16 onzas (450 g) de fideos", "450 g de fideos"],
    ["horno a 350 °F (175 °C)", "horno a 175 °C"],
    ["horno a 175 °C (350 °F)", "horno a 175 °C"],
    ["200 g de harina", "200 g de harina"],
    ["2 tazas de arroz", "2 tazas de arroz"],
]));

caso("los grados Fahrenheit pasan a centígrados", () => comprobar(adaptarTexto, [
    ["horno a 350 °F", "horno a 180 °C"],
    ["a 400 grados Fahrenheit", "a 200 °C"],
    ["a 180 grados", "a 180 grados"],
]));

caso("las palabras cambian con su artículo y su adjetivo", () => comprobar(adaptarTexto, [
    ["Incorpora la piña picada", "Incorpora el ananá picado"],
    ["la mezcla de la piña", "la mezcla del ananá"],
    ["los cebollines picados", "las cebollas de verdeo picadas"],
    ["3 cebollines, picados", "3 cebollas de verdeo, picadas"],
    ["cebollines picados (cebollas de primavera)", "cebollas de verdeo picadas"],
    ["Mantequilla sin sal", "Manteca sin sal"],
    ["mantequilla de cacahuate", "manteca de maní"],
    ["2 aguacates maduros", "2 paltas maduras"],
    ["harina de maíz", "harina de maíz"],
    ["azúcar morena", "azúcar negra"],
]));

caso("\"de sal\" suelto queda como \"Sal\"", () => comprobar(adaptarIngrediente, [
    ["de sal", "Sal"],
    ["De 2 a 3 cucharadas de aceite", "De 2 a 3 cucharadas de aceite"],
    ["", ""],
    [undefined, undefined],
]));

caso("las órdenes pasan a vos", () => comprobar(adaptarPaso, [
    ["Calienta el aceite y agrega la cebolla.", "Calentá el aceite y agregá la cebolla."],
    ["Tapa la olla y deja cocinar 5 minutos.", "Tapá la olla y dejá cocinar 5 minutos."],
    ["Córtalo en tiras, mézclala y sírvelo.", "Cortalo en tiras, mezclala y servilo."],
    ["Ponlo en un plato y haz un pliegue.", "Ponelo en un plato y hacé un pliegue."],
    ["Si quieres, puedes usar papas.", "Si querés, podés usar papas."],
    ["Asegúrate de que esté frío.", "Asegurate de que esté frío."],
]));

caso("lo que no es una orden queda igual", () => ["Agregá la mezcla a la cocina.", "Mezcla de especias para la salsa.", "Cuando el agua hierve, está lista.",
    "Se sirve frío y se corta en trozos.", "Revolvé hasta que la salsa espese."].forEach(texto => assert.equal(adaptarPaso(texto), texto)));

caso("adaptar dos veces da lo mismo, y no toca la clave de los ingredientes", () => {
    const recetas = fs.readdirSync("mocks").filter(archivo => archivo.startsWith("detalle_es")).map(archivo => JSON.parse(fs.readFileSync(`mocks/${archivo}`)));
    assert.ok(recetas.length > 0);
    for (const receta of recetas) {
        const adaptada = adaptarReceta(receta);
        assert.deepEqual(adaptarReceta(adaptada), adaptada);
        assert.deepEqual(adaptada.extendedIngredients.map(i => i.name), receta.extendedIngredients.map(i => i.name));
        assert.doesNotMatch(JSON.stringify([adaptada.title, adaptada.extendedIngredients.map(i => i.original)]), /onza|libra|mantequilla|calabac/i);
    }
});

caso("sin asteriscos sueltos", () => {
    assert.equal(adaptarIngrediente("2 pechugas de pollo deshuesadas *"), "2 pechugas de pollo deshuesadas");
    assert.equal(adaptarTexto("*Opcional: sal*, y pimienta"), "Opcional: sal, y pimienta");
});

caso("45 minutos sin preparación ni cocción es que no se sabe", () => {
    assert.equal(minutosDeReceta({ readyInMinutes: 45, preparationMinutes: null, cookingMinutes: null }), null);
    assert.equal(minutosDeReceta({ readyInMinutes: 45, preparationMinutes: -1, cookingMinutes: -1 }), null);
    assert.equal(minutosDeReceta({ readyInMinutes: 45, preparationMinutes: 20, cookingMinutes: 25 }), 45);
    assert.equal(minutosDeReceta({ readyInMinutes: 30 }), 30);
    assert.equal(minutosDeReceta({}), null);
});

caso("pasos que nombran los ingredientes por su lugar", () => {
    const con = (step) => citaIngredientesPorNumero({ analyzedInstructions: [{ steps: [{ step }] }] });
    assert.equal(con("Mezclá los primeros 5 ingredientes."), true);
    assert.equal(con("Batí los primeros cuatro ingredientes."), true);
    assert.equal(con("Combine the first five ingredients."), true);
    assert.equal(con("Mezclá todos los ingredientes."), false);
    assert.equal(citaIngredientesPorNumero({ instructions: "Sumá los últimos 3 ingredientes" }), true);
    assert.equal(citaIngredientesPorNumero(null), false);
});

caso("las que quedaron en inglés o no existen no se tocan", () => {
    const ingles = { id: 1, title: "6 onzas", extendedIngredients: [] };
    assert.equal(adaptarReceta(ingles), ingles);
    assert.equal(adaptarReceta(null), null);
});

if (fallas > 0) process.exitCode = 1;
