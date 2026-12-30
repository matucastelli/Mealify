// Prueba el plan de ejemplo (src/lib/ejemplo.js): el que se ve sin cuenta y el de la portada.
// Uso: node scripts/probar-ejemplo.mjs
import assert from "node:assert/strict";
import { comprasDelEjemplo, comprasDePortada, crearPlanEjemplo, recetasEjemplo, RECETAS_PORTADA } from "../src/lib/ejemplo.js";
import { macrosDelDia } from "../src/lib/macros.js";
import { esSimple } from "../src/lib/simples.js";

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

const plan = crearPlanEjemplo();

caso("cada día tiene algo para ver, con todas sus calorías", () => {
    for (const [dia, franjas] of Object.entries(plan)) {
        const total = macrosDelDia(franjas, recetasEjemplo);
        assert.ok(total.calorias > 0, dia);
        assert.equal(total.sinDatos, 0, dia);
    }
});

caso("todas las recetas del plan existen", () => {
    const ids = Object.values(plan).flatMap(dia => Object.values(dia).flat()).map(({ id }) => id).filter(id => !esSimple(id));
    ids.forEach(id => assert.ok(recetasEjemplo.has(id), id));
    assert.equal(new Set(ids).size, recetasEjemplo.size);
});

caso("cada plan es una copia nueva", () => {
    crearPlanEjemplo().lunes.almuerzo.pop();
    assert.equal(crearPlanEjemplo().lunes.almuerzo.length, 1);
});

caso("cada cosa de las listas tiene nombre en español, pasillo y paquete", () => {
    const listas = [comprasDelEjemplo(plan, 1), comprasDelEjemplo(plan, 12), ...RECETAS_PORTADA.map(receta => comprasDePortada([receta]))];
    for (const { clave, nombre, pasillo, comprar } of listas.flat()) {
        assert.ok(comprar, `${clave} sin paquete`);
        assert.notEqual(pasillo, "Otros", clave);
        assert.ok(nombre.toLowerCase() !== clave || ["pasta", "ketchup"].includes(clave), `${clave} sin traducir`);
    }
});

caso("las calorías coinciden con los macros (4, 9 y 4 por gramo)", () => {
    for (const { title, macros: { calorias, proteinas, grasas, carbohidratos } } of recetasEjemplo.values()) {
        const deMacros = proteinas * 4 + grasas * 9 + carbohidratos * 4;
        assert.ok(Math.abs(deMacros - calorias) / calorias < 0.1, `${title}: ${calorias} y ${deMacros}`);
    }
});

caso("con más recetas, la lista de la portada junta lo repetido", () => {
    const juntas = comprasDePortada(RECETAS_PORTADA);
    const sueltas = RECETAS_PORTADA.flatMap(receta => comprasDePortada([receta]));
    assert.ok(juntas.length < sueltas.length);
    assert.equal(new Set(juntas.map(({ clave }) => clave)).size, juntas.length);
    assert.deepEqual(comprasDePortada([]), []);
});

if (fallas > 0) process.exit(1);
