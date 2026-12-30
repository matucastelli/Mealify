// Comprueba qué se anota de cada error, sin red ni base: se mira el pedido que saldría.
// Uso: node scripts/probar-errores.mjs
import assert from "node:assert/strict";

process.env.VITE_SUPABASE_URL = "https://prueba.supabase.co";
process.env.SUPABASE_CLAVE_SECRETA = "clave-de-prueba";
process.env.SPOONACULAR_KEY = "clave-de-spoonacular";

const { limpiarMensaje, anotarError } = await import("../api/_lib/anotarError.js");
const { registrarError } = await import("../api/_lib/registrarError.js");
const { default: recibir } = await import("../api/error.js");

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

let pedidos = [];
let responder = () => new Response(null, { status: 204 });
globalThis.fetch = async (url, { body, signal } = {}) => {
    pedidos.push({ url: String(url), datos: JSON.parse(body) });
    return responder(signal);
};
const consola = console.error;
let registros = [];
async function anotado(hacer, entorno = "production") {
    process.env.VERCEL_ENV = entorno;
    pedidos = [];
    registros = [];
    console.error = (...partes) => registros.push(partes.join(" "));
    try {
        await hacer();
    } finally {
        console.error = consola;
    }
    return pedidos.map(({ datos }) => datos);
}

await caso("lo que escribió la persona no se anota", () => {
    assert.equal(limpiarMensaje(`SyntaxError: Unexpected token 'h', "hola soy Ana" is not valid JSON`), `SyntaxError: Unexpected token 'h', "…" is not valid JSON`);
    assert.equal(limpiarMensaje(`invalid input syntax for type date: "ayer"`), `invalid input syntax for type date: "…"`);
    assert.equal(limpiarMensaje(`quedó abierta "hola`), `quedó abierta "…"`);
});
await caso("los nombres de tablas y reglas sí", () => {
    const texto = `new row for relation "compras" violates check constraint "compras_estado_check"`;
    assert.equal(limpiarMensaje(texto), texto);
});
await caso("se tapan mails, ids, direcciones con datos y claves largas", () => {
    assert.equal(limpiarMensaje("de ana.perez+1@example.com"), "de <mail>");
    assert.equal(limpiarMensaje("usuario 8c1f0b52-7f0e-4a53-9a43-0c5a3b1d2e4f"), "usuario <id>");
    assert.equal(limpiarMensaje("Error 500 al pedir /api/buscar?query=pollo&excluir=mani"), "Error 500 al pedir /api/buscar");
    assert.equal(limpiarMensaje(`token ${"a1B2".repeat(15)}`), "token <largo>");
});
await caso("no puede cerrar el bloque del resumen ni sumar renglones", () => {
    assert.equal(limpiarMensaje("a\n~~~\n```\n\u0000@todos"), "a ''' ''' @todos");
});

await caso("servidor: sin cuota, van el lugar y el motivo", async () => {
    const error = Object.assign(new Error("Request failed"), { response: { status: 402, data: { message: "Your daily points limit of 50 has been reached." } } });
    assert.deepEqual(await anotado(() => registrarError("Al buscar recetas", error)), [
        { origen_nuevo: "servidor", lugar_nuevo: "Al buscar recetas", mensaje_nuevo: "402 Your daily points limit of 50 has been reached." },
    ]);
});
await caso("servidor: un error del código dice dónde fue, y nunca va la clave", async () => {
    const [{ mensaje_nuevo: mensaje }] = await anotado(() => registrarError("Al buscar recetas", new TypeError("falló clave-de-spoonacular")));
    assert.match(mensaje, /^TypeError: falló <clave> at .*probar-errores\.mjs/);
    assert.ok(!registros.join().includes("clave-de-spoonacular"));
});
await caso("lo que no es un Error también se entiende", async () => {
    const [{ mensaje_nuevo: mensaje }] = await anotado(() => registrarError("Al borrar una cuenta", { message: "sin permiso" }));
    assert.equal(mensaje, "sin permiso");
});
await caso("el link de prueba va marcado y en la compu no se anota", async () => {
    const anotar = () => anotarError({ origen: "app", lugar: "plan", mensaje: "x" });
    assert.equal((await anotado(anotar, "preview"))[0].lugar_nuevo, "plan (link de prueba)");
    assert.deepEqual(await anotado(anotar, ""), []);
});
await caso("respeta los largos de la base", async () => {
    const [datos] = await anotado(() => anotarError({ origen: "app", lugar: "l".repeat(90), mensaje: "ab ".repeat(900) }));
    assert.ok(datos.lugar_nuevo.length <= 60 && datos.mensaje_nuevo.length <= 400);
    assert.equal((await anotado(() => anotarError({ origen: "app", lugar: "plan", mensaje: "?" })))[0].mensaje_nuevo, "Sin detalle");
});
await caso("si la base falla o no contesta, no se rompe nada", async () => {
    responder = () => new Response(JSON.stringify({ message: "no existe" }), { status: 404 });
    await anotado(() => anotarError({ origen: "app", lugar: "plan", mensaje: "x" }));
    assert.match(registros.join(), /No se pudo anotar el error/);
    responder = signal => new Promise((_, rechazar) => signal.addEventListener("abort", () => rechazar(signal.reason)));
    const inicio = Date.now();
    // Mantiene vivo a node: el temporizador de AbortSignal no lo hace
    const vivo = setInterval(() => {}, 500);
    await anotado(() => anotarError({ origen: "app", lugar: "plan", mensaje: "x" }));
    clearInterval(vivo);
    assert.ok(Date.now() - inicio < 4000, "esperó demasiado");
    responder = () => new Response(null, { status: 204 });
});

async function mandar({ method = "POST", origin = "https://mealify.test", ...pedido }) {
    const res = { setHeader() {}, status(codigo) { this.codigo = codigo; return this; }, json() { return this; } };
    const req = { method, headers: { origin, host: "mealify.test" }, ...pedido };
    if (pedido.roto) Object.defineProperty(req, "body", { get() { throw new Error("no es JSON"); } });
    const filas = await anotado(() => recibir(req, res));
    return { codigo: res.codigo, filas };
}
await caso("/api/error anota lo que manda la app", async () => {
    const { codigo, filas } = await mandar({ body: { lugar: "compras", mensaje: "TypeError: x is undefined (assets/index-a.js:1:20)" } });
    assert.equal(codigo, 200);
    assert.deepEqual(filas, [{ origen_nuevo: "app", lugar_nuevo: "compras", mensaje_nuevo: "TypeError: x is undefined (assets/index-a.js:1:20)" }]);
});
await caso("/api/error rechaza lo que no viene de la app o no se entiende", async () => {
    const bueno = { lugar: "plan", mensaje: "x" };
    for (const [pedido, esperado] of [
        [{ method: "GET" }, 405],
        [{ origin: "https://otra.test", body: bueno }, 403],
        [{ origin: undefined, headers: { host: "mealify.test" }, body: bueno }, 403],
        [{ body: { lugar: "plan" } }, 400],
        [{ body: { lugar: "plan", mensaje: { a: 1 } } }, 400],
        [{ roto: true }, 400],
        [{}, 400],
    ]) {
        const { codigo, filas } = await mandar(pedido);
        assert.equal(codigo, esperado, JSON.stringify(pedido));
        assert.deepEqual(filas, []);
    }
    assert.equal((await mandar({ body: { lugar: "@todos <b>", mensaje: "x" } })).filas[0].lugar_nuevo, "otro");
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exit(fallas === 0 ? 0 : 1);
