// Compara src/lib/macros.js con cuentas hechas a mano. Uso: node scripts/probar-macros.mjs
import assert from "node:assert/strict";
const comidas = (dia) => Object.fromEntries(Object.entries({ merienda: [], colaciones: [], ...dia }).map(([franja, ids]) => [franja, ids.map(id => ({ id, porciones: 1 }))]));
import { actualizarSinTocar, calcularObjetivo, estadoDelDia, macrosDelDia, metaPara, metasPara, promedioSemanal, validarPerfil, valoresIniciales } from "../src/lib/macros.js";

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

const ejemplo = { sexo: "hombre", edad: 30, altura: 178, peso: 80, actividad: "moderada", meta: "bajar", reparto: null };

caso("hombre de ejemplo, bajar", () => {
    // Basal 10·80 + 6,25·178 − 5·30 + 5 = 1.767,5; × 1,55 = 2.739,6 → 2.740; × 0,8 = 2.191,7 → 2.190
    // Proteínas 1,8 · 80 = 144 g; grasas 25 % de 2.190 = 547,5 kcal → 61 g; carbohidratos (2.190 − 576 − 547,5) / 4 = 266,6 → 267 g
    const objetivo = calcularObjetivo(ejemplo);
    assert.deepEqual(
        { calorias: objetivo.calorias, mantenimiento: objetivo.mantenimiento, minimo: objetivo.minimoAplicado, p: objetivo.proteinas, g: objetivo.grasas, c: objetivo.carbohidratos, recomendado: objetivo.esRecomendado },
        { calorias: 2190, mantenimiento: 2740, minimo: false, p: 144, g: 61, c: 267, recomendado: true },
    );
});

caso("hombre de ejemplo, subir", () => {
    // 2.739,6 × 1,1 = 3.013,6 → 3.010
    assert.equal(calcularObjetivo({ ...ejemplo, meta: "subir" }).calorias, 3010);
});

caso("mujer que cae en el mínimo de 1.200 kcal", () => {
    // Basal 10·45 + 6,25·150 − 5·60 − 161 = 926,5; × 1,2 = 1.111,8; × 0,8 = 889,4 → 890 < 1.200
    // Proteínas 81 g; grasas 300 kcal → 33 g; carbohidratos (1.200 − 324 − 300) / 4 = 144 g
    const objetivo = calcularObjetivo({ sexo: "mujer", edad: 60, altura: 150, peso: 45, actividad: "sedentaria", meta: "bajar", reparto: null });
    assert.deepEqual(
        { calorias: objetivo.calorias, minimo: objetivo.minimoAplicado, p: objetivo.proteinas, g: objetivo.grasas, c: objetivo.carbohidratos },
        { calorias: 1200, minimo: true, p: 81, g: 33, c: 144 },
    );
});

caso("reparto propio (2,2 g/kg y 30 %)", () => {
    // Proteínas 176 g; grasas 657 kcal → 73 g; carbohidratos (2.190 − 704 − 657) / 4 = 207,3 → 207 g
    const objetivo = calcularObjetivo({ ...ejemplo, reparto: { proteinaPorKg: 2.2, grasasPct: 30 } });
    assert.deepEqual(
        { p: objetivo.proteinas, g: objetivo.grasas, c: objetivo.carbohidratos, recomendado: objetivo.esRecomendado },
        { p: 176, g: 73, c: 207, recomendado: false },
    );
});

caso("estados del día con objetivo de 2.190 kcal", () => {
    assert.deepEqual(estadoDelDia(2300, 2190, 3), { estado: "en-objetivo", diferencia: 110 });
    assert.deepEqual(estadoDelDia(2500, 2190, 3), { estado: "de-mas", diferencia: 310 });
    assert.deepEqual(estadoDelDia(1900, 2190, 2), { estado: "de-menos", diferencia: 290 });
    assert.equal(estadoDelDia(0, 2190, 0), null);
    // Con comidas sin planificar no se dice que falta; que se pasó, sí
    assert.deepEqual(estadoDelDia(1900, 2190, 2, false), { estado: "incompleto", diferencia: 290 });
    assert.deepEqual(estadoDelDia(2300, 2190, 2, false), { estado: "en-objetivo", diferencia: 110 });
    assert.deepEqual(estadoDelDia(2500, 2190, 2, false), { estado: "de-mas", diferencia: 310 });
});

caso("validación del formulario", () => {
    const { valores, errores } = validarPerfil({ sexo: "", edad: "14", altura: "", peso: "80,55", actividad: "moderada" });
    assert.deepEqual(valores, { actividad: "moderada", peso: 80.6 });
    assert.deepEqual(Object.keys(errores).sort(), ["altura", "edad", "sexo"]);
    assert.equal(errores.edad, "Tiene que estar entre 15 y 100 años.");
});

caso("altura en metros: se entiende en cm", () => {
    for (const altura of ["1,65", "1.65", " 1,65 ", "165"]) assert.deepEqual(validarPerfil({ altura }), { valores: { altura: 165 }, errores: {} });
    assert.equal(validarPerfil({ altura: "2" }).valores.altura, 200);
    // 1,10 m y 2,40 m siguen fuera de rango, y "16" no son metros
    for (const altura of ["1,1", "2,4", "16", "0", "-1,65"]) assert.equal(validarPerfil({ altura }).errores.altura, "Tiene que estar entre 120 y 230 cm.");
    // Solo la altura se convierte
    assert.ok(validarPerfil({ peso: "1,65" }).errores.peso);
});

caso("a menores de 18 no se les ofrece bajar", () => {
    const nombres = edad => metasPara(edad).map(meta => meta.valor);
    assert.deepEqual(nombres(17), ["mantener", "subir"]);
    assert.deepEqual(nombres("17"), ["mantener", "subir"]);
    assert.deepEqual(nombres(18), ["bajar", "mantener", "subir"]);
    // Sin edad o a medio escribir ("1" antes del "18"), están todas
    for (const edad of ["", "1", undefined]) assert.equal(nombres(edad).length, 3);
    assert.equal(metaPara({ edad: 17, meta: "bajar" }), "mantener");
    assert.equal(metaPara({ edad: 17, meta: "subir" }), "subir");
    assert.equal(metaPara({ edad: 18, meta: "bajar" }), "bajar");
});

caso("un perfil guardado con 17 años y bajar se calcula como mantener", () => {
    // Basal 10·80 + 6,25·178 − 5·17 + 5 = 1.832,5; × 1,55 = 2.840,4 → 2.840
    const objetivo = calcularObjetivo({ ...ejemplo, edad: 17 });
    assert.deepEqual([objetivo.calorias, objetivo.mantenimiento, objetivo.factorMeta], [2840, 2840, 1]);
    // Con 18: 1.827,5 × 1,55 × 0,8 = 2.266,1 → 2.270
    assert.equal(calcularObjetivo({ ...ejemplo, edad: 18 }).calorias, 2270);
    assert.equal(validarPerfil({ edad: "17", meta: "bajar" }).valores.meta, "mantener");
    assert.equal(validarPerfil({ edad: "18", meta: "bajar" }).valores.meta, "bajar");
});

caso("un cambio de afuera no pisa lo que se está editando", () => {
    // Edad editada a 45 sin guardar, y se carga un peso de 78,5
    const editados = { ...valoresIniciales(ejemplo), edad: "45" };
    const conPeso = { ...ejemplo, peso: 78.5 };
    assert.deepEqual(actualizarSinTocar(editados, ejemplo, conPeso), { ...valoresIniciales(ejemplo), edad: "45", peso: "78,5" });
    // El peso también estaba editado: queda lo escrito
    assert.equal(actualizarSinTocar({ ...editados, peso: "81" }, ejemplo, conPeso).peso, "81");
    // Sin perfil (se cerró la sesión) o con el primero, no queda nada de lo anterior
    assert.deepEqual(actualizarSinTocar(editados, ejemplo, null), valoresIniciales(null));
    assert.deepEqual(actualizarSinTocar({ ...valoresIniciales(null), edad: "45" }, null, ejemplo), valoresIniciales(ejemplo));
});

const recetas = new Map([
    ["1", { macros: { calorias: 726, proteinas: 57, grasas: 43, carbohidratos: 24 } }],
    ["2", { macros: { calorias: 543, proteinas: 17, grasas: 16, carbohidratos: 84 } }],
    ["3", { title: "Sin nutrición", macros: null }],
    ["4", null],
]);

caso("macros de un día", () => {
    // "1" dos veces (almuerzo y cena) + "2": 726·2 + 543 = 1.995 kcal; P 131, G 102, C 132.
    // "3" no tiene macros y "4" falló: sin datos. "5" todavía carga: no cuenta
    const dia = comidas({ desayuno: ["2", "3"], almuerzo: ["1", "4"], cena: ["1", "5"] });
    assert.deepEqual(macrosDelDia(dia, recetas), { calorias: 1995, proteinas: 131, grasas: 102, carbohidratos: 132, conDatos: 3, sinDatos: 2, simplesSinDatos: 0, sinMacros: [], vacias: ["merienda"], completo: false });
    assert.deepEqual(macrosDelDia(comidas({ desayuno: [], almuerzo: [], cena: [] }), recetas), { calorias: 0, proteinas: 0, grasas: 0, carbohidratos: 0, conDatos: 0, sinDatos: 0, simplesSinDatos: 0, sinMacros: [], vacias: ["desayuno", "almuerzo", "merienda", "cena"], completo: false });
});

caso("las porciones multiplican, y se redondea al final", () => {
    const empanadillas = new Map([["6", { macros: { calorias: 135, proteinas: 5, grasas: 4, carbohidratos: 19 } }], ...recetas]);
    const dia = (items) => ({ desayuno: [], almuerzo: items, merienda: [], cena: [], colaciones: [] });
    const total = macrosDelDia(dia([{ id: "6", porciones: 6 }]), empanadillas);
    assert.deepEqual([total.calorias, total.proteinas, total.conDatos], [810, 30, 1]);
    // 543 ÷ 2 = 271,5 y 135 ÷ 2 = 67,5: son 339, no 272 + 68 = 340
    assert.equal(macrosDelDia(dia([{ id: "2", porciones: 0.5 }, { id: "6", porciones: 0.5 }]), empanadillas).calorias, 339);
    // Una sola media porción también da un número entero de calorías
    assert.equal(macrosDelDia(dia([{ id: "2", porciones: 0.5 }]), empanadillas).calorias, 272);
});

caso("un día está completo con recetas con datos en todas las comidas", () => {
    assert.equal(macrosDelDia(comidas({ desayuno: ["1"], almuerzo: ["2"], merienda: ["1"], cena: ["1", "2"] }), recetas).completo, true);
    assert.deepEqual(macrosDelDia(comidas({ desayuno: [], almuerzo: ["2"], merienda: ["1"], cena: ["1"] }), recetas).vacias, ["desayuno"]);
    // Falta un dato, o todavía carga
    assert.equal(macrosDelDia(comidas({ desayuno: ["1"], almuerzo: ["3"], merienda: ["1"], cena: ["1"] }), recetas).completo, false);
    assert.equal(macrosDelDia(comidas({ desayuno: ["1"], almuerzo: ["5"], merienda: ["1"], cena: ["1"] }), recetas).completo, false);
});

caso("promedio semanal solo con los días que tienen datos", () => {
    // (1.995 + 543) / 2 = 1.269; P (131 + 17) / 2 = 74; G (102 + 16) / 2 = 59; C (132 + 84) / 2 = 108.
    // El día vacío y el que solo tiene recetas sin datos no cuentan
    const dias = [
        { calorias: 1995, proteinas: 131, grasas: 102, carbohidratos: 132, conDatos: 3, sinDatos: 0, vacias: [], completo: true },
        { calorias: 543, proteinas: 17, grasas: 16, carbohidratos: 84, conDatos: 1, sinDatos: 0, vacias: ["desayuno", "cena"], completo: false },
        { calorias: 0, proteinas: 0, grasas: 0, carbohidratos: 0, conDatos: 0, sinDatos: 0 },
        { calorias: 0, proteinas: 0, grasas: 0, carbohidratos: 0, conDatos: 0, sinDatos: 1 },
    ];
    assert.deepEqual(promedioSemanal(dias), { dias: 2, aMedioArmar: 1, completo: false, calorias: 1269, proteinas: 74, grasas: 59, carbohidratos: 108 });
    assert.equal(promedioSemanal(dias.slice(0, 1)).completo, true);
    assert.equal(promedioSemanal(dias.slice(2)), null);
});

caso("los números se pueden escribir con su unidad, y el error dice qué falta", () => {
    const valor = (campo, texto) => { const { valores, errores } = validarPerfil({ [campo]: texto }); return valores[campo] ?? errores[campo]; };
    for (const [campo, texto, esperado] of [["peso", "67kg", 67], ["peso", "67,5 kilos", 67.5], ["altura", "165cm", 165], ["altura", "1,65 m", 165], ["altura", "165 CM.", 165], ["edad", "30 años", 30], ["edad", 30, 30], ["edad", "30,0", 30]]) assert.equal(valor(campo, texto), esperado, texto);
    assert.equal(valor("edad", "  "), "Completá este dato.");
    assert.equal(valor("edad", "treinta"), "Escribí solo el número, por ejemplo 30.");
    assert.equal(valor("peso", "kg"), "Escribí solo el número, por ejemplo 70,5.");
    assert.equal(valor("edad", "30,7"), "Escribí la edad sin decimales, por ejemplo 30.");
    assert.equal(valor("proteinaPorKg", "x"), "Escribí solo el número.");
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} caso(s) con fallas`);
process.exit(fallas === 0 ? 0 : 1);
