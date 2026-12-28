// Comprueba cómo cambian las cantidades de los ingredientes al elegir otras porciones, también con
// las recetas de mocks/. Uso: node scripts/probar-cantidades.mjs
// Con --lista muestra todos los ingredientes guardados a la mitad y al doble, para leerlos a ojo
import assert from "node:assert/strict";
import fs from "node:fs";
import { escalarIngrediente } from "../src/lib/cantidades.js";
import { adaptarReceta } from "../src/lib/textoReceta.js";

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

const comprobar = (casos) => casos.forEach(([texto, factor, esperado]) => assert.equal(escalarIngrediente(texto, factor), esperado));

caso("los de las recetas guardadas", () => comprobar([
    ["2 huevos", 0.5, "1 huevo"],
    ["1/4 de taza de miel", 2, "½ taza de miel"],
    ["2 cucharadas de aceite", 0.5, "1 cucharada de aceite"],
    ["1 cucharada de maicena", 2, "2 cucharadas de maicena"],
    ["De 2 a 3 cucharadas de cebollas de verdeo picadas", 2, "De 4 a 6 cucharadas de cebollas de verdeo picadas"],
    ["aproximadamente 2 tazas de floretes de coliflor", 0.5, "aproximadamente 1 taza de floretes de coliflor"],
    ["430 g de trozos de ananá", 0.5, "215 g de trozos de ananá"],
    ["1 lata (400 g) de tomates", 2, "2 latas (400 g) de tomates"],
    ["1 lata de 430 g de garbanzos", 2, "2 latas de 430 g de garbanzos"],
    ["2 tazas (300 g) de harina", 0.5, "1 taza (150 g) de harina"],
    ["2/3 de taza de agua (para 2 tandas de cocción)", 0.5, "⅓ taza de agua (para 2 tandas de cocción)"],
    ["Pimienta al gusto", 2, "Pimienta al gusto"],
    ["un par de pizcas de ají molido, opcional", 2, "un par de pizcas de ají molido, opcional"],
]));

caso("con las porciones originales no cambia nada", () => {
    ["1/4 de taza de miel", "2 1/2 tazas de caldo", "1 huevo", ""].forEach(texto => assert.equal(escalarIngrediente(texto, 1), texto));
    assert.equal(escalarIngrediente(undefined, 2), undefined);
});

caso("lo que se cuenta cambia con sus adjetivos", () => comprobar([
    ["1 cebolla grande picada", 2, "2 cebollas grandes picadas"],
    ["2 cebollas grandes picadas", 0.5, "1 cebolla grande picada"],
    ["1 morrón verde picado", 3, "3 morrones verdes picados"],
    ["3 morrones rojos", 1 / 3, "1 morrón rojo"],
    ["1 pollo entero", 2, "2 pollos enteros"],
    ["1 zucchini, cortado en trozos del tamaño de un bocado", 2, "2 zucchinis, cortados en trozos del tamaño de un bocado"],
    ["4 mitades de pechuga de pollo deshuesadas y sin piel, cortadas en cubos de 2,5 cm", 0.25, "1 mitad de pechuga de pollo deshuesada y sin piel, cortada en cubos de 2,5 cm"],
    ["3 cebollas de verdeo, picadas, con las partes blancas y verdes separadas", 1 / 3, "1 cebolla de verdeo, picada, con las partes blancas y verdes separadas"],
    ["¾ de cebolla morada, picada", 2, "1½ cebollas moradas, picadas"],
    ["2 dientes de ajo, picados", 0.5, "1 diente de ajo, picado"],
    ["2 huevos duros", 0.5, "1 huevo duro"],
    ["2 nueces", 0.5, "1 nuez"],
    ["1 limón", 2, "2 limones"],
    ["2 tomates maduros", 0.5, "1 tomate maduro"],
    // Los adjetivos son de lo que hay adentro, no del envase ni de la medida
    ["2 latas de zanahorias cortadas", 0.5, "1 lata de zanahorias cortadas"],
    ["1 taza de cebolla picada", 2, "2 tazas de cebolla picada"],
    ["2 cucharadas colmadas de azúcar", 0.5, "1 cucharada colmada de azúcar"],
]));

caso("fracciones y números redondos", () => comprobar([
    ["1 taza de arroz", 1.5, "1½ tazas de arroz"],
    ["2 1/2 tazas de caldo", 2, "5 tazas de caldo"],
    ["2½ tazas de caldo", 0.5, "1¼ tazas de caldo"],
    ["1 y 1/2 tazas de leche", 2, "3 tazas de leche"],
    ["1 taza y media de leche", 2, "3 tazas de leche"],
    ["1 huevo", 0.5, "½ huevo"],
    ["De 25 a 30 tapas", 0.5, "De 13 a 15 tapas"],
    ["1,1 kg de pollo", 0.5, "550 g de pollo"],
    ["1,4 kg de pollo", 2, "2,8 kg de pollo"],
    ["600 g de papas", 3, "1,8 kg de papas"],
    ["1-2 cucharadas de aceite", 2, "2-4 cucharadas de aceite"],
    ["3 dientes de ajo", 0.75, "2½ dientes de ajo"],
    ["9 piezas de calamansi", 0.75, "7 piezas de calamansi"],
    ["5-6 dientes de ajo", 0.5, "2½-3 dientes de ajo"],
    // Los dos extremos dan lo mismo
    ["De 25 a 26 tapas", 0.5, "13 tapas"],
]));

caso("si queda muy poco, pasa a una medida más chica", () => comprobar([
    ["1/4 de taza de miel", 0.25, "1 cucharada de miel"],
    ["1 cucharada de aceite", 1 / 3, "1 cucharadita de aceite"],
    ["1 cucharadita de sal", 0.01, "1 pizca de sal"],
    ["2 cucharaditas de salsa de soja", 1 / 24, "unas gotas de salsa de soja"],
]));

caso("si hay otra cantidad en el mismo renglón, también cambia", () => comprobar([
    ["1 taza más 2 cucharadas de harina", 2, "2 tazas más 4 cucharadas de harina"],
    ["1 huevo y 1 yema", 2, "2 huevos y 2 yemas"],
    ["Sal y 1 cucharada de pimienta", 2, "Sal y 2 cucharadas de pimienta"],
    ["5 g de levadura seca o 15 g de fresca", 0.5, "2,5 g de levadura seca o 7,5 g de fresca"],
    ["1 cebolla grande o 2 chicas", 2, "2 cebollas grandes o 4 chicas"],
    ["200 g / 2 tazas de harina", 0.5, "100 g / 1 taza de harina"],
    ["1 taza de harina común disuelta en 1 de agua", 2, "2 tazas de harina común disuelta en 2 de agua"],
    ["8 papas (unos 900 g en total)", 0.5, "4 papas (unos 450 g en total)"],
    // Estas no son cantidades
    ["2 zanahorias, cortadas en 2 o 3 trozos", 2, "4 zanahorias, cortadas en 2 o 3 trozos"],
    ["1 papa, en tiras de 5 cm y 1 cm de ancho", 2, "2 papas, en tiras de 5 cm y 1 cm de ancho"],
]));

caso("números escritos con letras y cantidades que no van primero", () => comprobar([
    ["media taza de leche", 2, "1 taza de leche"],
    ["un huevo", 2, "2 huevos"],
    ["Una cebolla, picada", 3, "3 cebollas, picadas"],
    ["Jugo de 1 limón", 2, "Jugo de 2 limones"],
    ["El jugo y la ralladura de medio limón", 2, "El jugo y la ralladura de 1 limón"],
    ["un poco de sal", 2, "un poco de sal"],
    ["Harina 0000 para espolvorear", 2, "Harina 0000 para espolvorear"],
    ["2 % de grasa", 2, "2 % de grasa"],
]));

caso("si quedó en inglés, cambia el número y nada más", () => {
    [["2 to 3 cups of flour", 2, "4 to 6 cups of flour"], ["1 onion, chopped", 2, "2 onion, chopped"], ["1 (14 ounce) can tomatoes", 2, "2 (14 ounce) can tomatoes"], ["1/4 cup honey", 0.5, "⅛ cup honey"]]
        .forEach(([texto, factor, esperado]) => assert.equal(escalarIngrediente(texto, factor, { concordar: false }), esperado));
});

const guardados = [...new Set(fs.readdirSync("mocks").filter(archivo => archivo.startsWith("detalle_es")).flatMap(archivo => {
    const datos = JSON.parse(fs.readFileSync(`mocks/${archivo}`));
    const receta = adaptarReceta({ ...datos, idioma: "es" });
    return receta.extendedIngredients.map(({ original }) => original);
}))];

caso(`los ${guardados.length} ingredientes de mocks/ quedan bien con cualquier factor`, () => {
    assert.ok(guardados.length > 40);
    for (const texto of guardados) {
        for (const factor of [1 / 24, 0.25, 0.5, 1, 1.5, 2, 3, 36]) {
            const nuevo = escalarIngrediente(texto, factor);
            assert.doesNotMatch(nuevo, /NaN|undefined|Infinity/, `${texto} × ${factor}`);
            assert.doesNotMatch(nuevo, /^(?:De )?0(?![,\d])/, `${texto} × ${factor}: ${nuevo}`);
            assert.doesNotMatch(nuevo, /^(?:1|[¼½¾⅓⅔⅛]) (?:tazas|cucharadas|cucharaditas)/, `${texto} × ${factor}: ${nuevo}`);
        }
    }
});

if (process.argv.includes("--lista")) {
    guardados.forEach(texto => console.log(`\n${texto}\n   ½  ${escalarIngrediente(texto, 0.5)}\n   2  ${escalarIngrediente(texto, 2)}\n  ¾  ${escalarIngrediente(texto, 0.75)}`));
}

console.log(fallas ? `\n${fallas} caso(s) con fallas` : "\nTodo bien");
process.exit(fallas ? 1 : 0);
