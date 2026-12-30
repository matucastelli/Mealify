// Comprueba la dirección y el título de cada sección, búsqueda y receta.
// Uso: node scripts/probar-ruta.mjs
import assert from "node:assert/strict";
import { hashDeLugar, hashDeReceta, lugarDesdeHash, recetaDesdeHash, SECCIONES, tituloDeLugar } from "../src/lib/ruta.js";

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
    for (const seccion of secciones) assert.deepEqual(lugarDesdeHash(hashDeLugar({ seccion, termino: "" })), { seccion, termino: "" });
    assert.equal(hashDeLugar({ seccion: "favoritos", termino: "" }), "#/favoritos");
});

caso("lo que no es una sección da null", () => {
    for (const hash of ["", "#", "#/", "#/cualquiera", "#favoritos", "#/favoritos/1", "#/constructor", "#error=access_denied", "#/buscar/", "#/buscar/a/b", "#/receta/1"]) {
        assert.equal(lugarDesdeHash(hash), null, hash);
    }
});

caso("cada búsqueda va y vuelve, con cualquier letra", () => {
    assert.equal(hashDeLugar({ seccion: "buscar", termino: "pollo" }), "#/buscar/pollo");
    for (const termino of ["ñoquis de ricota", "pollo c/ papas", "100% vegano", "¿milanesa?", "a#b&c=d", "🍕 pizza"]) {
        assert.deepEqual(lugarDesdeHash(hashDeLugar({ seccion: "buscar", termino })), { seccion: "buscar", termino }, termino);
        // Lo que devuelve el navegador es lo mismo que se le dio
        assert.equal(new URL(hashDeLugar({ seccion: "buscar", termino }), "https://ejemplo.test/").hash, hashDeLugar({ seccion: "buscar", termino }));
    }
    // En las otras secciones no se nombra lo que se buscó
    assert.equal(hashDeLugar({ seccion: "favoritos", termino: "pollo" }), "#/favoritos");
    // Cortada a la mitad, o en blanco, abre Buscar
    for (const hash of ["#/buscar/%E0%A4%A", "#/buscar/%20"]) assert.deepEqual(lugarDesdeHash(hash), { seccion: "buscar", termino: "" });
});

caso("cada receta tiene su dirección", () => {
    assert.equal(hashDeReceta(632810), "#/receta/632810");
    assert.equal(recetaDesdeHash("#/receta/632810"), "632810");
    for (const hash of ["", "#/receta", "#/receta/", "#/receta/abc", "#/receta/12/3", "#/receta/-1", "#/receta/../1", "#/buscar"]) assert.equal(recetaDesdeHash(hash), null, hash);
});

caso("cada sección tiene su título y la portada, solo el nombre", () => {
    assert.equal(tituloDeLugar({ seccion: "compras", termino: "pollo" }), "Compras · Mealify");
    assert.equal(tituloDeLugar({ seccion: "buscar", termino: "" }), "Buscar · Mealify");
    assert.equal(tituloDeLugar({ seccion: "buscar", termino: "pollo" }), "Buscar: pollo · Mealify");
    assert.equal(tituloDeLugar({ seccion: "favoritos", termino: "" }, "Pollo Turbo"), "Pollo Turbo · Mealify");
    assert.equal(tituloDeLugar({ seccion: null, termino: "" }), "Mealify");
});

caso("una búsqueda larguísima se corta, sin partir una letra", () => {
    assert.equal(lugarDesdeHash(hashDeLugar({ seccion: "buscar", termino: "a".repeat(200) })).termino, "a".repeat(80));
    const { termino } = lugarDesdeHash(hashDeLugar({ seccion: "buscar", termino: "🍕".repeat(100) }));
    assert.equal(termino, "🍕".repeat(80));
    assert.equal(lugarDesdeHash(hashDeLugar({ seccion: "buscar", termino })).termino, termino);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exit(fallas === 0 ? 0 : 1);
