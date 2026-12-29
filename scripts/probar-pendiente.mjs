// Comprueba lo que queda pendiente mientras se crea la cuenta.
// Uso: node scripts/probar-pendiente.mjs
import assert from "node:assert/strict";
import { descartarPendiente, guardarPendiente, tomarPendiente } from "../src/lib/pendiente.js";

const guardado = new Map();
globalThis.sessionStorage = {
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

const receta = { id: 663971, title: "Pollo Turbo", image: "pollo.jpg", imageType: "jpg", dishTypes: ["dinner"], macros: { calorias: 726 } };

caso("se toma una sola vez", () => {
    guardarPendiente({ tipo: "plan", receta });
    assert.deepEqual(tomarPendiente(), { tipo: "plan", receta });
    assert.equal(tomarPendiente(), null);
});

caso("de la receta guarda solo lo que hace falta para mostrarla", () => {
    guardarPendiente({ tipo: "favorito", receta: { ...receta, instructions: "largas", extendedIngredients: [{}] } });
    assert.deepEqual(tomarPendiente(), { tipo: "favorito", receta });
});

caso("la última reemplaza a la anterior", () => {
    guardarPendiente({ tipo: "plan", receta });
    guardarPendiente({ tipo: "favorito", receta: { ...receta, id: 1 } });
    assert.equal(tomarPendiente().receta.id, 1);
    assert.equal(tomarPendiente(), null);
});

caso("descartada, no queda nada", () => {
    guardarPendiente({ tipo: "plan", receta });
    descartarPendiente();
    assert.equal(tomarPendiente(), null);
});

caso("un valor roto da null y se borra", () => {
    guardarPendiente({ tipo: "plan", receta });
    const [clave] = guardado.keys();
    for (const roto of ["{", "null", "3", "[]", "{}", '{"tipo":"plan"}', '{"tipo":"otro","receta":{"id":1}}', '{"tipo":"plan","receta":{}}']) {
        guardado.set(clave, roto);
        assert.equal(tomarPendiente(), null, roto);
        assert.equal(guardado.size, 0, roto);
    }
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exit(fallas === 0 ? 0 : 1);
