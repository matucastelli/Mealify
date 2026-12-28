// Comprueba el enlace y el título de cada sección.
// Uso: node scripts/probar-ruta.mjs
import assert from "node:assert/strict";
import { hashDeSeccion, SECCIONES, seccionDesdeHash, tituloDeSeccion } from "../src/lib/ruta.js";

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

caso("las cinco secciones van y vuelven", () => {
    const secciones = SECCIONES.map(({ seccion }) => seccion);
    assert.deepEqual(secciones, ["buscar", "favoritos", "planificador", "compras", "progreso"]);
    for (const seccion of secciones) assert.equal(seccionDesdeHash(hashDeSeccion(seccion)), seccion);
    assert.equal(hashDeSeccion("favoritos"), "#/favoritos");
});

caso("lo que no es una sección da null", () => {
    for (const hash of ["", "#", "#/", "#/cualquiera", "#favoritos", "#/favoritos/1", "#/constructor", "#error=access_denied"]) {
        assert.equal(seccionDesdeHash(hash), null, hash);
    }
});

caso("cada sección tiene su título y la portada, solo el nombre", () => {
    assert.equal(tituloDeSeccion("compras"), "Lista de compras · Mealify");
    assert.equal(tituloDeSeccion("buscar"), "Buscar · Mealify");
    assert.equal(tituloDeSeccion(null), "Mealify");
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exit(fallas === 0 ? 0 : 1);
