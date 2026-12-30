// Prueba api/cuenta.js contra el Supabase real, con dos usuarios de prueba que se borran al final.
// Uso: node scripts/probar-borrar.mjs (necesita las claves de Supabase en .env)
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import handler from "../api/cuenta.js";

process.loadEnvFile(".env");
const { VITE_SUPABASE_URL, VITE_SUPABASE_CLAVE_PUBLICABLE, SUPABASE_CLAVE_SECRETA } = process.env;
const TABLAS = ["perfiles", "favoritos", "plan", "compras", "agregados", "pesos"];

const crearCliente = clave => createClient(VITE_SUPABASE_URL, clave, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = crearCliente(SUPABASE_CLAVE_SECRETA);
const creados = [];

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

function sinError({ data, error }) {
    if (error) throw error;
    return data;
}

// Un usuario con una fila en cada tabla
async function crearUsuario() {
    const email = `prueba-borrar-${randomUUID()}@example.com`;
    const password = `Aa1!${randomUUID()}`;
    const { user } = sinError(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
    creados.push(user.id);
    const cliente = crearCliente(VITE_SUPABASE_CLAVE_PUBLICABLE);
    const { session } = sinError(await cliente.auth.signInWithPassword({ email, password }));
    sinError(await cliente.rpc("importar_datos", {
        datos: {
            perfil: null, personas: 2, perfil_omitido: true,
            favoritos: [{ id: 1, title: "Prueba", image: "https://img.spoonacular.com/recipes/1-556x370.jpg", imageType: "jpg" }],
            plan: [{ semana: "2026-12-28", dia: "lunes", franja: "cena", receta_id: "1", orden: 0 }],
            compras: [{ semana: "2026-12-28", clave: "sal", estado: "marcada" }],
            agregados: [{ semana: "2026-12-28", nombre: "Pan", estado: "pendiente", orden: 0 }],
            pesos: [{ fecha: "2026-12-27", kg: 70 }],
        },
    }));
    return { id: user.id, cliente, token: session.access_token };
}

async function contarFilas(id) {
    const cuentas = await Promise.all(TABLAS.map(tabla =>
        admin.from(tabla).select("usuario_id", { count: "exact" }).eq("usuario_id", id)));
    return cuentas.map(respuesta => sinError(respuesta).length);
}

async function llamar({ method = "DELETE", authorization, ...resto } = {}) {
    const respuesta = { codigo: null, datos: null, encabezados: {} };
    const res = {
        setHeader: (nombre, valor) => { respuesta.encabezados[nombre] = valor; },
        status: (codigo) => { respuesta.codigo = codigo; return res; },
        json: (datos) => { respuesta.datos = datos; },
    };
    await handler({ method, headers: { authorization }, query: {}, ...resto }, res);
    return respuesta;
}

try {
    const [ana, beto, salio] = await Promise.all([crearUsuario(), crearUsuario(), crearUsuario()]);

    await caso("solo acepta DELETE", async () => {
        for (const method of ["GET", "POST", "PUT", "PATCH"]) {
            assert.equal((await llamar({ method, authorization: `Bearer ${ana.token}` })).codigo, 405, method);
        }
    });

    await caso("sin una sesión válida da 401", async () => {
        const [cabecera, contenido, firma] = ana.token.split(".");
        const deBeto = JSON.parse(Buffer.from(contenido, "base64url"));
        const alterado = Buffer.from(JSON.stringify({ ...deBeto, sub: beto.id })).toString("base64url");
        const invalidas = [
            undefined, "", "Bearer", "Bearer ", ana.token, "Bearer cualquiera",
            `Bearer ${cabecera}.${alterado}.${firma}`,
            `Bearer ${VITE_SUPABASE_CLAVE_PUBLICABLE}`,
        ];
        for (const [i, authorization] of invalidas.entries()) {
            assert.equal((await llamar({ authorization })).codigo, 401, `caso ${i}`);
        }
    });

    await caso("con una sesión ya cerrada da 401", async () => {
        sinError(await salio.cliente.auth.signOut({ scope: "local" }));
        assert.equal((await llamar({ authorization: `Bearer ${salio.token}` })).codigo, 401);
    });

    await caso("nada de lo anterior borró datos", async () => {
        for (const { id } of [ana, beto, salio]) assert.deepEqual(await contarFilas(id), [1, 1, 1, 1, 1, 1]);
    });

    await caso("si falla Supabase da 500, sin detalles y sin borrar", async () => {
        const errorOriginal = console.error;
        console.error = () => {};
        process.env.SUPABASE_CLAVE_SECRETA = "";
        try {
            const { codigo, datos } = await llamar({ authorization: `Bearer ${ana.token}` });
            assert.deepEqual([codigo, datos], [500, { error: "No se pudo borrar la cuenta" }]);
        } finally {
            process.env.SUPABASE_CLAVE_SECRETA = SUPABASE_CLAVE_SECRETA;
            console.error = errorOriginal;
        }
        assert.deepEqual(await contarFilas(ana.id), [1, 1, 1, 1, 1, 1]);
    });

    await caso("borra la cuenta de la sesión y todos sus datos, aunque el pedido nombre a otro", async () => {
        const respuesta = await llamar({
            authorization: `Bearer ${ana.token}`, query: { id: beto.id, usuario_id: beto.id }, body: { id: beto.id },
        });
        assert.deepEqual([respuesta.codigo, respuesta.datos], [200, { ok: true }]);
        assert.equal(respuesta.encabezados["Cache-Control"], "no-store");
        assert.deepEqual(await contarFilas(ana.id), [0, 0, 0, 0, 0, 0]);
        assert.ok((await admin.auth.admin.getUserById(ana.id)).error);
        assert.deepEqual(await contarFilas(beto.id), [1, 1, 1, 1, 1, 1]);
    });

    await caso("repetir el pedido da 401, y la sesión se puede cerrar igual en el dispositivo", async () => {
        assert.equal((await llamar({ authorization: `Bearer ${ana.token}` })).codigo, 401);
        assert.equal((await ana.cliente.auth.signOut({ scope: "local" })).error, null);
        assert.equal((await ana.cliente.auth.getSession()).data.session, null);
    });

    await caso("con la cuenta borrada, un dispositivo que quedó abierto no puede guardar nada", async () => {
        const viejo = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_CLAVE_PUBLICABLE, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { Authorization: `Bearer ${ana.token}` } },
        });
        const { error } = await viejo.from("pesos").insert({ fecha: "2026-12-27", kg: 70 });
        assert.ok(error);
        assert.deepEqual(await contarFilas(ana.id), [0, 0, 0, 0, 0, 0]);
    });
} catch (error) {
    fallas++;
    console.log(`FALLA al preparar la prueba: ${error.message}`);
} finally {
    for (const id of creados) await admin.auth.admin.deleteUser(id);
    const quedan = (await Promise.all(creados.map(id => admin.auth.admin.getUserById(id)))).filter(({ data }) => data?.user != null);
    if (quedan.length > 0) fallas++;
    console.log(quedan.length === 0 ? "Usuarios de prueba borrados" : `Quedaron ${quedan.length} usuarios de prueba sin borrar`);
}

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
