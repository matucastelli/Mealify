// Comprueba que al deshacer, el plan y los favoritos vuelvan a quedar como estaban.
// Uso: node scripts/probar-plan.mjs
import assert from "node:assert/strict";
import { agregarFavorito, cambiarPorciones, eliminarReceta, getFavoritos, getPlan, getPlanes, getVistaPlan, guardarPlan, guardarVistaPlan, insertarReceta, moverReceta, toggleFavorito } from "../src/lib/storage.js";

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
const LUNES = { semana: SEMANA, dia: "lunes", franja: "cena" };
const MARTES = { semana: SEMANA, dia: "martes", franja: "almuerzo" };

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
    assert.equal(moverReceta("1", LUNES, MARTES), true);
    assert.deepEqual(getPlan(SEMANA).martes.almuerzo, [receta("1", 3)]);
    planCon(["1", "2"]);
    assert.equal(moverReceta("1", LUNES, MARTES), false);
    assert.equal(moverReceta("1", LUNES, LUNES, 1), true);
    assert.deepEqual(cena(), ["2", "1"]);
});

caso("mover a otra semana conserva las porciones, y deshacerlo deja las dos como estaban", () => {
    const OTRA = "2027-01-04";
    const destino = { ...LUNES, semana: OTRA };
    planCon(["1", "2", "3"]);
    cambiarPorciones("2", SEMANA, "lunes", "cena", 1.5);
    insertarReceta(receta("9"), OTRA, "lunes", "cena", 0);
    const antes = getPlanes();
    assert.equal(moverReceta("2", LUNES, destino), true);
    assert.deepEqual(cena(), ["1", "3"]);
    assert.deepEqual(getPlan(OTRA).lunes.cena, [receta("9"), receta("2", 1.5)]);
    assert.equal(moverReceta("2", destino, LUNES, 1), true);
    assert.deepEqual(getPlanes(), antes);
    // Si allá ya está, no se mueve ni se pierde
    insertarReceta(receta("2"), OTRA, "lunes", "cena", 0);
    const conLasDos = getPlanes();
    assert.equal(moverReceta("2", LUNES, destino), false);
    assert.deepEqual(getPlanes(), conLasDos);
});

caso("al mover la última receta de una semana, esa semana queda vacía y la otra se crea", () => {
    planCon(["1"]);
    assert.equal(moverReceta("1", LUNES, { ...MARTES, semana: "2027-01-04" }), true);
    assert.deepEqual(Object.keys(getPlanes()), ["2027-01-04"]);
});

caso("cómo se ve el plan: se recuerda, y un valor que no va es el día", () => {
    assert.equal(getVistaPlan(), "dia");
    guardarVistaPlan("semana");
    assert.equal(getVistaPlan(), "semana");
    guardado.set("vistaPlan", "mes");
    assert.equal(getVistaPlan(), "dia");
});

caso("cambiar las porciones de una comida no toca lo demás", () => {
    planCon(["1", "2"]);
    insertarReceta(receta("1"), SEMANA, "martes", "cena", 0);
    insertarReceta(receta("1"), "2027-01-04", "lunes", "cena", 0);
    cambiarPorciones("1", SEMANA, "lunes", "cena", 6);
    assert.deepEqual(getPlan(SEMANA).lunes.cena, [receta("1", 6), receta("2")]);
    assert.deepEqual(getPlan(SEMANA).martes.cena, [receta("1")]);
    assert.deepEqual(getPlan("2027-01-04").lunes.cena, [receta("1")]);
    // Lo simple conserva sus valores
    const banana = { id: "simple:banana", porciones: 1, simple: { nombre: "Banana", calorias: 105 } };
    insertarReceta(banana, SEMANA, "lunes", "colaciones", 0);
    cambiarPorciones("simple:banana", SEMANA, "lunes", "colaciones", 0.5);
    assert.deepEqual(getPlan(SEMANA).lunes.colaciones, [{ ...banana, porciones: 0.5 }]);
});

caso("cambiar las porciones de algo que ya no está, o a un valor que no va, no hace nada", () => {
    planCon(["1"]);
    const antes = localStorage.getItem("planes");
    cambiarPorciones("9", SEMANA, "lunes", "cena", 2);
    for (const mal of [0, 1.25, 13, null]) cambiarPorciones("1", SEMANA, "lunes", "cena", mal);
    assert.equal(localStorage.getItem("planes"), antes);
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
