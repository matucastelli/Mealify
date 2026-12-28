// Comprueba que un error de Spoonacular quede registrado sin la clave.
// Uso: node scripts/probar-registro.mjs
import assert from "node:assert/strict";
import { format } from "node:util";
import axios, { AxiosError } from "axios";

const CLAVE = "clave-secreta-de-prueba";
process.env.SPOONACULAR_KEY = CLAVE;
delete process.env.DEEPL_KEY;
// Como en producción: sin leer ni escribir mocks
process.env.VERCEL_ENV = "production";

const { default: buscar } = await import("../api/buscar.js");
const { default: detalle } = await import("../api/detalle.js");
const { default: random } = await import("../api/random.js");
const { registrarError } = await import("../api/_lib/registrarError.js");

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

// Lo que quedaría escrito en los registros de Vercel
async function registrado(hacer) {
    const original = console.error;
    const lineas = [];
    console.error = (...partes) => lineas.push(format(...partes));
    try {
        await hacer();
    } finally {
        console.error = original;
    }
    return lineas.join("\n");
}

async function pedir(handler, query) {
    const respuesta = {
        setHeader() {},
        status(codigo) { this.codigo = codigo; return this; },
        json(datos) { this.datos = datos; return this; },
    };
    const texto = await registrado(() => handler({ query }, respuesta));
    return { ...respuesta, texto };
}

for (const [nombre, handler, query] of [
    ["buscar", buscar, { query: "pollo" }],
    ["detalle", detalle, { id: "1" }],
    ["random", random, { cantidad: "4" }],
]) {
    await caso(`${nombre}: sin cuota, registra el código y el motivo pero no la clave`, async () => {
        axios.defaults.adapter = async config => {
            assert.ok(config.url.includes(CLAVE), "el pedido tiene que llevar la clave");
            const response = { status: 402, statusText: "Payment Required", headers: {}, config, data: { message: "Your daily points limit of 50 has been reached." } };
            throw new AxiosError("Request failed with status code 402", "ERR_BAD_REQUEST", config, { path: config.url }, response);
        };
        const { codigo, texto, datos } = await pedir(handler, query);
        assert.equal(codigo, 500);
        assert.ok(!texto.includes(CLAVE), "la clave quedó en el registro");
        assert.ok(!JSON.stringify(datos).includes(CLAVE), "la clave salió en la respuesta");
        assert.match(texto, /402/);
        assert.match(texto, /daily points limit/);
    });

    await caso(`${nombre}: sin conexión, tampoco aparece la clave`, async () => {
        axios.defaults.adapter = async config => {
            throw new AxiosError("getaddrinfo ENOTFOUND api.spoonacular.com", "ENOTFOUND", config, { path: config.url });
        };
        const { codigo, texto } = await pedir(handler, query);
        assert.equal(codigo, 500);
        assert.ok(!texto.includes(CLAVE), "la clave quedó en el registro");
        assert.match(texto, /ENOTFOUND/);
    });
}

await caso("si la clave viene en el mensaje, se tapa", async () => {
    const texto = await registrado(() => registrarError("Falló:", new Error(`Invalid URL: https://x/?apiKey=${CLAVE}`)));
    assert.ok(!texto.includes(CLAVE));
    assert.match(texto, /Invalid URL/);
});

await caso("un error del código conserva dónde pasó", async () => {
    const texto = await registrado(() => registrarError("Falló:", new TypeError("algo no existe")));
    assert.match(texto, /TypeError: algo no existe/);
    assert.match(texto, /probar-registro\.mjs/);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exit(fallas === 0 ? 0 : 1);
