// Comprueba que al deshacer, el plan y los favoritos vuelvan a quedar como estaban.
// Uso: node scripts/probar-plan.mjs
import assert from "node:assert/strict";
import { agregarFavorito, eliminarReceta, getFavoritos, getPlan, guardarPlan, insertarReceta, moverReceta, toggleFavorito } from "../src/lib/storage.js";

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

const SEMANA = "2026-12-28";
const receta = (id, porciones = 1) => ({ id, porciones });

function planCon(ids) {
    const plan = getPlan(SEMANA);
    plan.lunes.cena = ids.map(id => receta(id));
    guardarPlan(SEMANA, plan);
}
const idsDe = (dia, franja) => getPlan(SEMANA)[dia][franja].map(item => item.id);
const cena = () => idsDe("lunes", "cena");

caso("quitar una receta e insertarla en su lugar deja la franja igual", () => {
    for (const [id, indice] of [["1", 0], ["2", 1], ["3", 2]]) {
        planCon(["1", "2", "3"]);
        eliminarReceta(id, SEMANA, "lunes", "cena");
        assert.equal(insertarReceta(receta(id), SEMANA, "lunes", "cena", indice), true);
        assert.deepEqual(cena(), ["1", "2", "3"]);
    }
});

caso("insertar una que ya está devuelve false y no cambia nada", () => {
    planCon(["1", "2", "3"]);
    const antes = localStorage.getItem("planes");
    assert.equal(insertarReceta(receta("3", 2), SEMANA, "lunes", "cena", 0), false);
    assert.equal(localStorage.getItem("planes"), antes);
});

caso("si la franja se achicó mientras tanto, va al final", () => {
    planCon(["1"]);
    assert.equal(insertarReceta(receta("3"), SEMANA, "lunes", "cena", 2), true);
    assert.deepEqual(cena(), ["1", "3"]);
});

caso("insertar en una franja no toca las demás ni las otras semanas", () => {
    planCon(["1"]);
    const antes = getPlan(SEMANA);
    insertarReceta(receta("9"), SEMANA, "martes", "almuerzo", 0);
    insertarReceta(receta("9"), "2027-01-04", "martes", "cena", 0);
    antes.martes.almuerzo = [receta("9")];
    assert.deepEqual(getPlan(SEMANA), antes);
});

caso("mover conserva las porciones, y a una comida que ya la tiene no la mueve", () => {
    insertarReceta(receta("1", 3), SEMANA, "lunes", "cena", 0);
    assert.equal(moverReceta("1", SEMANA, "lunes", "cena", "martes", "almuerzo"), true);
    assert.deepEqual(getPlan(SEMANA).martes.almuerzo, [receta("1", 3)]);
    planCon(["1", "2"]);
    assert.equal(moverReceta("1", SEMANA, "lunes", "cena", "martes", "almuerzo"), false);
    assert.equal(moverReceta("1", SEMANA, "lunes", "cena", "lunes", "cena", 1), true);
    assert.deepEqual(cena(), ["2", "1"]);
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
