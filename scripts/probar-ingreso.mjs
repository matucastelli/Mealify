// Prueba las validaciones y los mensajes de src/lib/ingreso.js. Uso: node scripts/probar-ingreso.mjs
import assert from "node:assert/strict";
import {
    CANTIDAD_REGLAS, LARGO_CODIGO, limpiarCodigo, mensajeDeError, revisarContrasena, validarCodigo,
    validarContrasena, validarContrasenaNueva, validarEmail, validarNuevaYRepetida,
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

caso("para entrar alcanza con escribir una contraseña, aunque no cumpla las reglas de las nuevas", () => {
    assert.ok(validarContrasena(""));
    assert.equal(validarContrasena("corta"), undefined);
});

caso("la contraseña nueva dice todo lo que le falta", () => {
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

caso("solo cuentan los símbolos y las letras que acepta Supabase", () => {
    for (const simbolo of "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~") assert.equal(revisarContrasena(`Cocina26${simbolo}`).falta, null, simbolo);
    for (const otro of [" ", "ñ", "¿", "€", "á"]) assert.match(revisarContrasena(`Cocina26${otro}`).falta, /símbolo/, otro);
    assert.match(revisarContrasena("Ñandú26!").falta ?? "", /mayúscula/);
});

caso("la contraseña repetida se compara recién cuando la primera está bien", () => {
    assert.deepEqual(validarNuevaYRepetida("Cocina26!", "Cocina26!"), { contrasena: undefined, repetida: undefined });
    assert.match(validarNuevaYRepetida("Cocina26!", "").repetida, /otra vez/);
    assert.match(validarNuevaYRepetida("Cocina26!", "Cocina26").repetida, /no coinciden/);
    const conError = validarNuevaYRepetida("Cocina", "otra");
    assert.ok(conError.contrasena);
    assert.equal(conError.repetida, undefined);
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
