// Comprueba en qué estado queda cada receta según lo que conteste /api/detalle, sin red.
// Uso: node scripts/probar-recetas.mjs
import assert from "node:assert/strict";
import { buscarRecetas } from "../src/lib/api.js";
import { estadoReceta, leerReceta, obtenerRecetaCacheada } from "../src/lib/cacheRecetas.js";

let fallas = 0;
async function caso(nombre, prueba) {
    try {
        await prueba();
        console.log(`ok    ${nombre}`);
    } catch (error) {
        fallas++;
        console.log(`FALLA ${nombre}\n      ${error.message.split("\n").join("\n      ")}`);
    }
}

const contestar = (status, datos) => {
    globalThis.fetch = async () => ({ ok: status === 200, status, json: async () => datos });
};

await caso("sin conexión y falla del servidor no son lo mismo", async () => {
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    await assert.rejects(buscarRecetas("pollo"), error => error.sinConexion === true);
    contestar(500, {});
    await assert.rejects(buscarRecetas("pollo"), error => !error.sinConexion);
    // Contestó algo que no es JSON: tampoco es la conexión
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("Unexpected token"); } });
    await assert.rejects(buscarRecetas("pollo"), error => !error.sinConexion);
    contestar(200, { results: [] });
    assert.deepEqual(await buscarRecetas("pollo"), { recetas: [], total: 0 });
    contestar(200, { results: [{ id: 1 }], totalResults: 618 });
    assert.deepEqual(await buscarRecetas("pollo", 10), { recetas: [{ id: 1 }], total: 618 });
});

await caso("sin pedirla, todavía está cargando", () => {
    assert.equal(estadoReceta("1"), "cargando");
});

await caso("si el servidor falla queda como fallo, no como cargando", async () => {
    contestar(500, {});
    await assert.rejects(obtenerRecetaCacheada("1"));
    assert.equal(estadoReceta("1"), "fallo");
});

await caso("mientras se vuelve a pedir sigue como fallo y, si anda, queda lista", async () => {
    contestar(200, { id: 1, title: "Guiso", idioma: "es" });
    const pedido = obtenerRecetaCacheada("1");
    assert.equal(estadoReceta("1"), "fallo");
    await pedido;
    assert.equal(estadoReceta("1"), "lista");
    assert.equal(leerReceta("1").title, "Guiso");
});

await caso("una respuesta sin receta es que no existe", async () => {
    contestar(200, {});
    await obtenerRecetaCacheada("2");
    assert.equal(estadoReceta("2"), "noExiste");
});

await caso("da lo mismo el id como número o como texto", async () => {
    assert.equal(estadoReceta(1), "lista");
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} caso(s) con fallas`);
process.exit(fallas === 0 ? 0 : 1);
