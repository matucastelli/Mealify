// Comprueba las fechas de la semana del plan, la comida que se propone para cada receta y que
// "Empezar semana nueva" se pueda deshacer.
// Uso: node scripts/probar-semana.mjs
import assert from "node:assert/strict";
import { describirSemana, diaDeHoy, diaSiguiente, fechasDeLaSemana, sugerirFranja } from "../src/lib/semana.js";
import { asignarReceta, crearPlanVacio, getComprasMarcadas, getComprasOcultas, getPlanSemanal, guardarCompras, guardarPlan, restaurarCompras } from "../src/lib/storage.js";

const guardado = new Map();
globalThis.localStorage = {
    getItem: clave => guardado.get(clave) ?? null,
    setItem: (clave, valor) => guardado.set(clave, String(valor)),
    removeItem: clave => guardado.delete(clave),
};

let fallas = 0;
function caso(nombre, prueba) {
    guardado.clear();
    try {
        prueba();
        console.log(`ok    ${nombre}`);
    } catch (error) {
        fallas++;
        console.log(`FALLA ${nombre}\n      ${error.message.split("\n").join("\n      ")}`);
    }
}

caso("la semana va de lunes a domingo, también si hoy es domingo", () => {
    const lunes = new Date(2026, 11, 28, 0, 5);
    const domingo = new Date(2027, 0, 3, 23, 55);
    assert.equal(diaDeHoy(lunes), "lunes");
    assert.equal(diaDeHoy(domingo), "domingo");
    for (const hoy of [lunes, domingo]) {
        assert.deepEqual(fechasDeLaSemana(hoy).map(dia => dia.fecha.getDate()), [28, 29, 30, 31, 1, 2, 3]);
        assert.equal(describirSemana(hoy), "28 de diciembre al 3 de enero");
    }
});

caso("si la semana no cambia de mes, el mes se dice una sola vez", () => {
    assert.equal(describirSemana(new Date(2027, 0, 6)), "4 al 10 de enero");
});

caso("después del domingo viene el lunes", () => {
    assert.equal(diaSiguiente("sabado"), "domingo");
    assert.equal(diaSiguiente("domingo"), "lunes");
});

caso("propone la comida según el tipo de receta, mejor si está libre", () => {
    const libre = crearPlanVacio().lunes;
    assert.equal(sugerirFranja(["breakfast"], libre), "desayuno");
    assert.equal(sugerirFranja(["main course"], libre), "almuerzo");
    assert.equal(sugerirFranja(["main course"], { ...libre, almuerzo: ["1"] }), "cena");
    assert.equal(sugerirFranja(["main course"], { ...libre, almuerzo: ["1"], cena: ["2"] }), "almuerzo");
    assert.equal(sugerirFranja(["snack"], libre), null);
    assert.equal(sugerirFranja(undefined, libre), null);
});

caso("empezar otra semana y deshacerlo deja el plan y la lista como estaban", () => {
    asignarReceta("716429", "lunes", "cena");
    guardarCompras({ marcadas: ["garlic"], ocultas: ["rice"] });
    const anterior = { plan: getPlanSemanal(), marcadas: getComprasMarcadas(), ocultas: getComprasOcultas() };

    guardarPlan(crearPlanVacio());
    restaurarCompras();
    assert.deepEqual(getPlanSemanal(), crearPlanVacio());
    assert.deepEqual([getComprasMarcadas(), getComprasOcultas()], [[], []]);

    guardarPlan(anterior.plan);
    guardarCompras(anterior);
    assert.deepEqual(getPlanSemanal(), anterior.plan);
    assert.deepEqual([getComprasMarcadas(), getComprasOcultas()], [["garlic"], ["rice"]]);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
