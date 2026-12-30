// Prueba las cosas simples (una banana): la lista, el buscador, lo escrito a mano y cómo suman al día.
// Uso: node scripts/probar-simples.mjs
import assert from "node:assert/strict";
import { SIMPLES, buscarSimples, crearSimple, crearSimpleEscrito, esSimple, nombreSimple, validarSimple } from "../src/lib/simples.js";
import { macrosDelDia } from "../src/lib/macros.js";
import { porcionesEnElPlan } from "../src/lib/listaCompras.js";
import { describirCantidad } from "../src/lib/semana.js";
import { diferencias, filasDesdeLocal, localDesdeFilas } from "../src/lib/datosCuenta.js";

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

const dia = (comidas) => ({ desayuno: [], almuerzo: [], merienda: [], cena: [], colaciones: [], ...comidas });
const receta = (id) => ({ id, porciones: 1 });
const recetas = new Map([["1", { macros: { calorias: 500, proteinas: 30, grasas: 20, carbohidratos: 50 } }]]);
const banana = crearSimple("banana");

caso("cada una tiene clave única y válida para la base, nombre y fuente", () => {
    assert.equal(new Set(SIMPLES.map(simple => simple.clave)).size, SIMPLES.length);
    assert.equal(new Set(SIMPLES.map(simple => simple.nombre)).size, SIMPLES.length);
    SIMPLES.forEach(({ clave, nombre, fuente }) => {
        assert.match(clave, /^[a-z0-9-]{1,40}$/);
        assert.ok(nombre.length > 0 && nombre.length <= 60, clave);
        assert.match(fuente, /^((USDA \d+|etiquetas \(\d+\)), \d+ g( \+ )?)+$/, clave);
    });
});

caso("las calorías coinciden con los macros (15 %)", () => {
    SIMPLES.forEach(({ clave, calorias, proteinas, grasas, carbohidratos }) => {
        const cuenta = 4 * proteinas + 9 * grasas + 4 * carbohidratos;
        assert.ok(Math.abs(calorias - cuenta) <= cuenta * 0.15, `${clave}: ${calorias} y ${cuenta}`);
    });
});

caso("el buscador no distingue tildes ni mayúsculas, y busca por palabras", () => {
    assert.deepEqual(buscarSimples("BANÁNA "), buscarSimples("banana"));
    assert.equal(buscarSimples("banana")[0].clave, "banana");
    assert.ok(buscarSimples("mani").some(simple => simple.clave === "mani"));
    assert.deepEqual(buscarSimples("queso tostadas").map(simple => simple.clave), ["tostadas-queso"]);
    assert.equal(buscarSimples("").length, SIMPLES.length);
    assert.deepEqual(buscarSimples("mate"), []);
});

caso("lo elegido lleva su nombre y sus valores, sin la fuente", () => {
    assert.equal(banana.id, "simple:banana");
    assert.equal(banana.porciones, 1);
    assert.deepEqual(Object.keys(banana.simple), ["nombre", "calorias", "proteinas", "grasas", "carbohidratos"]);
    assert.ok(esSimple(banana.id));
    assert.ok(!esSimple("632810"));
    assert.equal(nombreSimple({ id: "simple:x" }), "Colación");
});

caso("lo escrito a mano: nombre obligatorio, calorías opcionales", () => {
    assert.deepEqual(validarSimple({ nombre: "  Medialuna   de grasa ", calorias: "" }), { valores: { nombre: "Medialuna de grasa", calorias: null }, errores: {} });
    assert.equal(validarSimple({ nombre: "a", calorias: "0" }).valores.calorias, 0);
    assert.equal(validarSimple({ nombre: "a", calorias: " 1.200 " }).valores.calorias, 1200);
    assert.ok(validarSimple({ nombre: "  ", calorias: "" }).errores.nombre);
    assert.ok(validarSimple({ nombre: "a".repeat(61), calorias: "" }).errores.nombre);
    assert.deepEqual(validarSimple({ nombre: "a".repeat(60), calorias: "3000" }).errores, {});
    ["3001", "-5", "abc", "1,5", "1.5", "1e3"].forEach(calorias => assert.ok(validarSimple({ nombre: "a", calorias }).errores.calorias, calorias));
});

caso("lo escrito a mano entra en la base y no se repite", () => {
    const [una, otra] = [1, 2].map(() => crearSimpleEscrito({ nombre: "ñ".repeat(60), calorias: 3000 }));
    assert.match(una.id, /^simple:[a-z0-9-]{1,40}$/);
    assert.notEqual(una.id, otra.id);
    assert.ok(JSON.stringify(una.simple).length <= 500);
});

caso("lo simple suma al día", () => {
    const total = macrosDelDia(dia({ almuerzo: [receta("1")], colaciones: [banana] }), recetas);
    assert.equal(total.calorias, 500 + banana.simple.calorias);
    assert.equal(total.proteinas, 30 + banana.simple.proteinas);
    assert.equal(total.conDatos, 2);
    assert.deepEqual([total.sinDatos, total.sinMacros], [0, []]);
});

caso("sin colaciones el día puede estar completo; sin merienda, no", () => {
    const completo = { desayuno: [receta("1")], almuerzo: [receta("1")], merienda: [banana], cena: [receta("1")] };
    assert.equal(macrosDelDia(dia(completo), recetas).completo, true);
    const total = macrosDelDia(dia({ ...completo, merienda: [] }), recetas);
    assert.deepEqual([total.vacias, total.completo], [["merienda"], false]);
});

caso("escrito sin calorías: falta el dato. Sin macros: suman las calorías y se aclara", () => {
    const sinCalorias = crearSimpleEscrito({ nombre: "Mate", calorias: null });
    const soloCalorias = crearSimpleEscrito({ nombre: "Medialuna", calorias: 200 });
    const total = macrosDelDia(dia({ merienda: [sinCalorias, soloCalorias] }), recetas);
    assert.deepEqual([total.calorias, total.proteinas, total.conDatos, total.sinDatos], [200, 0, 1, 1]);
    assert.equal(total.simplesSinDatos, 1);
    assert.deepEqual(total.sinMacros, ["Medialuna"]);
    // Cero calorías es un dato
    assert.equal(macrosDelDia(dia({ merienda: [crearSimpleEscrito({ nombre: "Agua", calorias: 0 })] }), recetas).sinDatos, 0);
    // Una fila sin `simple` no rompe la cuenta
    assert.equal(macrosDelDia(dia({ merienda: [receta("simple:x")] }), recetas).sinDatos, 1);
});

caso("las porciones de lo simple multiplican sus calorías", () => {
    const total = macrosDelDia(dia({ colaciones: [{ ...banana, porciones: 2 }] }), new Map());
    assert.equal(total.calorias, 210);
    assert.equal(total.carbohidratos, 54);
});

caso("lo simple no se pide como receta ni va a la lista de compras", () => {
    assert.deepEqual([...porcionesEnElPlan({ lunes: dia({ almuerzo: [receta("1")], colaciones: [banana] }) })], [["1", [1]]]);
});

caso("con algo simple se cuentan comidas, no recetas", () => {
    assert.equal(describirCantidad({ lunes: dia({ almuerzo: [receta("1")] }) }), "1 receta");
    assert.equal(describirCantidad({ lunes: dia({ almuerzo: [receta("1")], cena: [receta("2")] }) }), "2 recetas");
    assert.equal(describirCantidad({ lunes: dia({ almuerzo: [receta("1")], colaciones: [banana] }) }), "2 comidas");
    assert.equal(describirCantidad({ lunes: dia({ colaciones: [banana] }) }), "1 comida");
});

caso("lo escrito a mano va a la cuenta y vuelve igual, sin guardarse de nuevo", () => {
    const vacio = () => dia();
    const plan = Object.fromEntries(["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].map(nombre => [nombre, vacio()]));
    plan.lunes.colaciones = [banana, crearSimpleEscrito({ nombre: "Medialuna", calorias: 200 }), crearSimpleEscrito({ nombre: "Mate", calorias: null })];
    const filas = filasDesdeLocal({ favoritos: [], planes: { "2026-12-28": plan }, compras: {}, agregados: {}, personas: 1, perfil: null, perfilOmitido: false, pesos: [] });
    assert.deepEqual(localDesdeFilas(filas).planes, { "2026-12-28": plan });
    // La base devuelve las claves en otro orden
    const traidas = { ...filas, plan: filas.plan.map(fila => ({ ...fila, simple: Object.fromEntries(Object.entries(fila.simple).reverse()) })) };
    assert.deepEqual(diferencias(filas, filasDesdeLocal({ ...localDesdeFilas(traidas) })), []);
});

caso("se encuentra por su otro nombre, y se guarda con el suyo", () => {
    for (const texto of ["medialuna", "Medialunas", "croissant"]) assert.deepEqual(buscarSimples(texto).map(({ clave }) => clave), ["croissant"]);
    assert.equal(crearSimple("croissant").simple.nombre, "Croissant");
    assert.equal("tambien" in crearSimple("croissant").simple, false);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
