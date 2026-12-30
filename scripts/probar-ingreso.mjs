// Prueba las validaciones y los mensajes de src/lib/ingreso.js. Uso: node scripts/probar-ingreso.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
    CANTIDAD_REGLAS, LARGO_CODIGO, limpiarCodigo, mensajeDeError, revisarContrasena, validarCodigo,
    validarContrasena, validarContrasenaNueva, validarEmail, validarNuevaYRepetida,
} from "../src/lib/ingreso.js";
import { armarPedido, leerVuelta } from "../src/lib/google.js";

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

await caso("a Google va el resumen del secreto, y se vuelve a la app", async () => {
    const { direccion, guardado } = await armarPedido("https://mealify.test");
    const { secreto, estado } = JSON.parse(guardado);
    const pedido = new URL(direccion).searchParams;
    assert.equal(pedido.get("redirect_uri"), "https://mealify.test/");
    assert.equal(pedido.get("nonce"), createHash("sha256").update(secreto).digest("hex"));
    assert.equal(pedido.get("state"), estado);
    assert.ok(!direccion.includes(secreto));
    assert.notEqual((await armarPedido("https://mealify.test")).guardado, guardado);
});

await caso("la vuelta de Google sirve solo si es la respuesta a lo que se pidió", () => {
    const guardado = JSON.stringify({ secreto: "s1", estado: "e1" });
    assert.deepEqual(leerVuelta("#state=e1&id_token=a.b.c&authuser=0", guardado), { token: "a.b.c", secreto: "s1" });
    for (const [hash, tenia] of [["#state=otro&id_token=a.b.c", guardado], ["#state=e1&id_token=a.b.c", null], ["#state=e1&id_token=a.b.c", "{roto"], ["#error=access_denied&state=e1", guardado]]) {
        assert.deepEqual(leerVuelta(hash, tenia), { token: null }, hash);
    }
    for (const hash of ["", "#/", "#/planificador", "#/buscar/state=1", "#/receta/12"]) assert.equal(leerVuelta(hash, guardado), null, hash);
});

await caso("mails válidos, con espacios alrededor", () => {
    for (const email of ["ana@ejemplo.com", "  ana@ejemplo.com ", "ana.b+c@sub.ejemplo.com.ar"]) assert.equal(validarEmail(email), undefined, email);
});

await caso("mails inválidos o vacíos", () => {
    for (const email of ["", "   ", "ana", "ana@", "ana@ejemplo", "@ejemplo.com", "ana b@ejemplo.com"]) assert.ok(validarEmail(email), email);
});

await caso("para entrar alcanza con escribir una contraseña, aunque no cumpla las reglas de las nuevas", () => {
    assert.ok(validarContrasena(""));
    assert.equal(validarContrasena("corta"), undefined);
});

await caso("la contraseña nueva dice todo lo que le falta", () => {
    const casos = [
        ["", 0, "minúscula, mayúscula, número, símbolo y 8 caracteres"],
        ["COCINA", 0, "minúscula, número, símbolo y 2 caracteres"],
        ["cocina", 0, "mayúscula, número, símbolo y 2 caracteres"],
        ["Cocina", 1, "número, símbolo y 2 caracteres"],
        ["Cocina2", 2, "símbolo y 1 carácter"],
        ["Cocina26", 3, "símbolo, como ! o #"], ["Coci26!", 3, "1 carácter"], ["Cocina26!", 4, null],
    ];
    for (const [contrasena, cumplidas, falta] of casos) {
        const revision = revisarContrasena(contrasena);
        assert.equal(revision.cumplidas, cumplidas, contrasena);
        assert.equal(revision.falta, falta, contrasena);
        assert.equal(validarContrasenaNueva(contrasena) === undefined, cumplidas === CANTIDAD_REGLAS, contrasena);
    }
    assert.equal(validarContrasenaNueva("Cocina"), "Falta: número, símbolo y 2 caracteres.");
});

await caso("solo cuentan los símbolos y las letras que acepta Supabase", () => {
    for (const simbolo of "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~") assert.equal(revisarContrasena(`Cocina26${simbolo}`).falta, null, simbolo);
    for (const otro of [" ", "ñ", "¿", "€", "á"]) assert.match(revisarContrasena(`Cocina26${otro}`).falta, /símbolo/, otro);
    assert.match(revisarContrasena("Ñandú26!").falta ?? "", /mayúscula/);
});

await caso("la contraseña repetida se compara recién cuando la primera está bien", () => {
    assert.deepEqual(validarNuevaYRepetida("Cocina26!", "Cocina26!"), { contrasena: undefined, repetida: undefined });
    assert.match(validarNuevaYRepetida("Cocina26!", "").repetida, /otra vez/);
    assert.match(validarNuevaYRepetida("Cocina26!", "Cocina26").repetida, /no coinciden/);
    const conError = validarNuevaYRepetida("Cocina", "otra");
    assert.ok(conError.contrasena);
    assert.equal(conError.repetida, undefined);
});

await caso("el código se puede pegar con espacios o guiones, y no se pasa del largo", () => {
    assert.equal(limpiarCodigo("481 723"), "481723");
    assert.equal(limpiarCodigo("481-723"), "481723");
    assert.equal(limpiarCodigo("48172399"), "481723");
    assert.equal(limpiarCodigo("abc"), "");
    assert.equal(LARGO_CODIGO, 6);
});

await caso("código incompleto", () => {
    assert.ok(validarCodigo("48172"));
    assert.equal(validarCodigo("481723"), undefined);
});

await caso("errores conocidos, sin conexión y desconocidos", () => {
    assert.match(mensajeDeError({ code: "invalid_credentials" }), /no coinciden/);
    assert.match(mensajeDeError({ code: "otp_expired" }), /venció/);
    assert.match(mensajeDeError({ name: "AuthRetryableFetchError" }), /conexión/);
    assert.match(mensajeDeError({ code: "algo_nuevo", message: "Something in English" }), /Algo salió mal/);
    assert.match(mensajeDeError(undefined), /Algo salió mal/);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
