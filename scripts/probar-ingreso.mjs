// Prueba las validaciones y los mensajes de src/lib/ingreso.js. Uso: node scripts/probar-ingreso.mjs
import assert from "node:assert/strict";
import {
    LARGO_CODIGO, LARGO_CONTRASENA, limpiarCodigo, mensajeDeError, validarCodigo,
    validarContrasena, validarContrasenaNueva, validarEmail,
} from "../src/lib/ingreso.js";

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

caso("mails válidos, con espacios alrededor", () => {
    for (const email of ["ana@ejemplo.com", "  ana@ejemplo.com ", "ana.b+c@sub.ejemplo.com.ar"]) assert.equal(validarEmail(email), undefined, email);
});

caso("mails inválidos o vacíos", () => {
    for (const email of ["", "   ", "ana", "ana@", "ana@ejemplo", "@ejemplo.com", "ana b@ejemplo.com"]) assert.ok(validarEmail(email), email);
});

caso("para entrar alcanza con escribir una contraseña; la nueva tiene un largo mínimo", () => {
    assert.ok(validarContrasena(""));
    assert.equal(validarContrasena("corta"), undefined);
    assert.ok(validarContrasenaNueva("x".repeat(LARGO_CONTRASENA - 1)));
    assert.equal(validarContrasenaNueva("x".repeat(LARGO_CONTRASENA)), undefined);
});

caso("el código se puede pegar con espacios o guiones, y no se pasa del largo", () => {
    assert.equal(limpiarCodigo("481 723"), "481723");
    assert.equal(limpiarCodigo("481-723"), "481723");
    assert.equal(limpiarCodigo("48172399"), "481723");
    assert.equal(limpiarCodigo("abc"), "");
    assert.equal(LARGO_CODIGO, 6);
});

caso("código incompleto", () => {
    assert.ok(validarCodigo("48172"));
    assert.equal(validarCodigo("481723"), undefined);
});

caso("errores conocidos, sin conexión y desconocidos", () => {
    assert.match(mensajeDeError({ code: "invalid_credentials" }), /no coinciden/);
    assert.match(mensajeDeError({ code: "otp_expired" }), /venció/);
    assert.match(mensajeDeError({ name: "AuthRetryableFetchError" }), /conexión/);
    assert.match(mensajeDeError({ code: "algo_nuevo", message: "Something in English" }), /Algo salió mal/);
    assert.match(mensajeDeError(undefined), /Algo salió mal/);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
