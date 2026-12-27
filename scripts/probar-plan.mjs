// Comprueba que al deshacer, el plan y los favoritos vuelvan a quedar como estaban.
// Uso: node scripts/probar-plan.mjs
import assert from "node:assert/strict";
import { agregarFavorito, eliminarReceta, getFavoritos, getPlanSemanal, insertarReceta, toggleFavorito } from "../src/lib/storage.js";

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

function planCon(ids) {
    const plan = getPlanSemanal();
    plan.lunes.cena = ids;
    localStorage.setItem("plan", JSON.stringify(plan));
}
const cena = () => getPlanSemanal().lunes.cena;

caso("quitar una receta e insertarla en su lugar deja la franja igual", () => {
    for (const [id, indice] of [["1", 0], ["2", 1], ["3", 2]]) {
        planCon(["1", "2", "3"]);
        eliminarReceta(id, "lunes", "cena");
        assert.equal(insertarReceta(id, "lunes", "cena", indice), true);
        assert.deepEqual(cena(), ["1", "2", "3"]);
    }
});

caso("insertar una que ya está devuelve false y no cambia nada", () => {
    planCon(["1", "2", "3"]);
    const antes = localStorage.getItem("plan");
    assert.equal(insertarReceta("3", "lunes", "cena", 0), false);
    assert.equal(localStorage.getItem("plan"), antes);
});

caso("si la franja se achicó mientras tanto, va al final", () => {
    planCon(["1"]);
    assert.equal(insertarReceta("3", "lunes", "cena", 2), true);
    assert.deepEqual(cena(), ["1", "3"]);
});

caso("insertar en una franja no toca las demás", () => {
    planCon(["1"]);
    const antes = getPlanSemanal();
    insertarReceta("9", "martes", "almuerzo", 0);
    antes.martes.almuerzo = ["9"];
    assert.deepEqual(getPlanSemanal(), antes);
});

caso("un favorito que vuelve queda al final", () => {
    const [a, b, c] = ["a", "b", "c"].map((title, i) => ({ id: i + 1, title }));
    [a, b, c].forEach(toggleFavorito);
    toggleFavorito(a);
    assert.equal(agregarFavorito(a), true);
    assert.deepEqual(getFavoritos(), [b, c, a]);
});

caso("deshacer un favorito que ya se volvió a guardar no lo saca ni lo repite", () => {
    const receta = { id: 1, title: "a" };
    toggleFavorito(receta);
    assert.equal(agregarFavorito(receta), false);
    assert.deepEqual(getFavoritos(), [receta]);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exit(fallas === 0 ? 0 : 1);
