// Compara src/lib/listaCompras.js con cuentas hechas a mano. Uso: node scripts/probar-compras.mjs
import assert from "node:assert/strict";
import { armarListaCompras, vecesEnElPlan } from "../src/lib/listaCompras.js";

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

const ingrediente = (name, amount, unit) => ({ name, amount, unit, aisle: "Produce" });
const guiso = { id: 1, title: "Guiso", servings: 4, extendedIngredients: [ingrediente("chicken", 800, "g"), ingrediente("eggs", 4, "")] };
const ensalada = { id: 2, title: "Ensalada", servings: 2, extendedIngredients: [ingrediente("chicken", 100, "g")] };

const plan = {
    lunes: { desayuno: [], almuerzo: ["1"], cena: ["2"] },
    martes: { desayuno: [], almuerzo: ["1"], cena: [] },
};
const fila = (lista, clave) => lista.find(i => i.clave === clave);

caso("veces de cada receta en la semana", () => {
    assert.deepEqual([...vecesEnElPlan(plan)], [["1", 2], ["2", 1]]);
});

caso("una porción para una persona", () => {
    // 800 g ÷ 4 porciones = 200 g
    assert.equal(fila(armarListaCompras([guiso], []), "chicken").totales.g, 200);
});

caso("receta repetida, sumada con otra", () => {
    // 2 × 200 g de guiso + 100 ÷ 2 = 50 g de ensalada
    const pollo = fila(armarListaCompras([guiso, ensalada], [], { veces: vecesEnElPlan(plan) }), "chicken");
    assert.equal(pollo.totales.g, 450);
    assert.deepEqual(pollo.recetas, ["Guiso ×2", "Ensalada"]);
    assert.equal(pollo.comprar, "500 g");
});

caso("de 1 a 2 personas se duplica", () => {
    const pollo = fila(armarListaCompras([guiso, ensalada], [], { veces: vecesEnElPlan(plan), personas: 2 }), "chicken");
    assert.equal(pollo.totales.g, 900);
    assert.equal(pollo.comprar, "1 kg");
});

caso("sin porciones (o en 0) se toma la receta entera", () => {
    assert.equal(fila(armarListaCompras([{ ...guiso, servings: 0 }], []), "chicken").totales.g, 800);
    assert.equal(fila(armarListaCompras([{ ...guiso, servings: undefined }], []), "chicken").totales.g, 800);
});

caso("los restos de dividir no suman una unidad de más", () => {
    // 2/5 + 7/5 + 1/5 da 2,0000000000000004: sin redondear, se comprarían 3
    const tomate = (id, amount, servings) => ({ id, title: `T${id}`, servings, extendedIngredients: [ingrediente("tomato", amount, "")] });
    const lista = armarListaCompras([tomate(1, 2, 5), tomate(2, 7, 5), tomate(3, 1, 5)], []);
    assert.equal(fila(lista, "tomato").totales.u, 2);
    assert.equal(fila(lista, "tomato").comprar, "2 unidades");
});

caso("los ocultos y las claves no cambian", () => {
    assert.deepEqual(armarListaCompras([guiso], ["chicken"], { personas: 3 }).map(i => i.clave), ["eggs"]);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} caso(s) con fallas`);
process.exit(fallas === 0 ? 0 : 1);
