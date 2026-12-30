// Comprueba en el Supabase real que cada usuario acceda solo a lo suyo.
// Crea dos usuarios de prueba (sin mandar mails) y los borra al terminar.
// Uso: node scripts/probar-rls.mjs (necesita las claves de Supabase en .env)
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env");
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_CLAVE_PUBLICABLE: publicable, SUPABASE_CLAVE_SECRETA: secreta } = process.env;

const crearCliente = (clave) => createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = crearCliente(secreta);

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

// Devuelve los datos o corta con el error de Supabase
async function bien(consulta) {
    const { data, error } = await consulta;
    assert.equal(error, null, `no esperaba el error ${error?.code}: ${error?.message}`);
    return data;
}

async function rechazado(consulta, codigo) {
    const { error } = await consulta;
    assert.equal(error?.code, codigo, `esperaba el error ${codigo} y vino ${error?.code ?? "ninguno"}: ${error?.message ?? ""}`);
    return error;
}

const SIN_PERMISO = "42501";
const VALIDACION = "23514";
const ERROR_DE_FUNCION = "P0001";

const receta = (id) => ({ id, title: "Pollo Turbo", image: "https://img.spoonacular.com/recipes/663971-312x231.jpg", imageType: "jpg" });

const PASADA = "2026-12-21";
const ESTA = "2026-12-28";

// Una fila de cada tabla, un cambio válido y la columna que identifica la fila
const TABLAS = {
    perfiles: { fila: { sexo: "mujer", edad: 30, altura: 165, actividad: "ligera", meta: "mantener", alergias: ["mani"] }, cambio: { edad: 31, alergias: [] } },
    favoritos: { fila: { receta_id: "663971", receta: receta(663971) }, cambio: { creado: "2026-01-01T00:00:00Z" } },
    plan: { fila: { semana: ESTA, dia: "lunes", franja: "cena", receta_id: "663971", orden: 0 }, cambio: { orden: 5, porciones: 2 } },
    compras: { fila: { semana: ESTA, clave: "chicken", estado: "marcada" }, cambio: { estado: "falta" } },
    agregados: { fila: { semana: ESTA, nombre: "Pan", orden: 0 }, cambio: { estado: "marcada" } },
    pesos: { fila: { fecha: "2026-12-01", kg: 60.5 }, cambio: { kg: 61 } },
};

// Los errores los escribe solo el servidor: ni con una cuenta se leen o se anotan
async function sinAccesoAErrores(cliente) {
    await rechazado(cliente.from("errores").select(), SIN_PERMISO);
    await rechazado(cliente.from("errores").insert({ origen: "app", lugar: "plan", mensaje: "x" }), SIN_PERMISO);
    await rechazado(cliente.rpc("anotar_error", { origen_nuevo: "app", lugar_nuevo: "plan", mensaje_nuevo: "x" }), SIN_PERMISO);
}

const idsCreados = [];
async function crearUsuario(nombre) {
    const email = `prueba-rls-${nombre}-${randomUUID()}@example.com`;
    const password = `Aa1!${randomUUID()}`;
    const { user } = await bien(admin.auth.admin.createUser({ email, password, email_confirm: true }));
    idsCreados.push(user.id);
    const cliente = crearCliente(publicable);
    await bien(cliente.auth.signInWithPassword({ email, password }));
    return { id: user.id, cliente };
}

try {
    const ana = await crearUsuario("a");
    const beto = await crearUsuario("b");
    const visita = crearCliente(publicable);

    await caso("errores: ni con cuenta ni sin cuenta se leen o se anotan", async () => {
        await sinAccesoAErrores(ana.cliente);
        await sinAccesoAErrores(visita);
    });

    for (const [tabla, { fila, cambio }] of Object.entries(TABLAS)) {
        const deAna = { ...fila, usuario_id: ana.id };
        const leerDeAna = async () => (await bien(ana.cliente.from(tabla).select()))[0];

        await caso(`${tabla}: Ana crea y lee lo suyo`, async () => {
            await bien(ana.cliente.from(tabla).insert(fila));
            const filas = await bien(ana.cliente.from(tabla).select());
            assert.equal(filas.length, 1);
            assert.equal(filas[0].usuario_id, ana.id);
        });
        await caso(`${tabla}: Beto no lee lo de Ana`, async () => {
            assert.deepEqual(await bien(beto.cliente.from(tabla).select()), []);
            assert.deepEqual(await bien(beto.cliente.from(tabla).select().eq("usuario_id", ana.id)), []);
        });
        await caso(`${tabla}: Beto no crea a nombre de Ana`, () => rechazado(beto.cliente.from(tabla).insert(deAna), SIN_PERMISO));
        await caso(`${tabla}: Beto no cambia ni borra lo de Ana`, async () => {
            const antes = await leerDeAna();
            assert.deepEqual(await bien(beto.cliente.from(tabla).update(cambio).eq("usuario_id", ana.id).select()), []);
            assert.deepEqual(await bien(beto.cliente.from(tabla).delete().eq("usuario_id", ana.id).select()), []);
            assert.deepEqual(await leerDeAna(), antes);
        });
        await caso(`${tabla}: Ana no pasa su fila a Beto`, () =>
            rechazado(ana.cliente.from(tabla).update({ usuario_id: beto.id }).eq("usuario_id", ana.id), SIN_PERMISO));
        await caso(`${tabla}: sin sesión no se lee, crea, cambia ni borra`, async () => {
            await rechazado(visita.from(tabla).select(), SIN_PERMISO);
            await rechazado(visita.from(tabla).insert(deAna), SIN_PERMISO);
            await rechazado(visita.from(tabla).update(cambio).eq("usuario_id", ana.id), SIN_PERMISO);
            await rechazado(visita.from(tabla).delete().eq("usuario_id", ana.id), SIN_PERMISO);
        });
        await caso(`${tabla}: Ana cambia y borra lo suyo`, async () => {
            assert.equal((await bien(ana.cliente.from(tabla).update(cambio).eq("usuario_id", ana.id).select())).length, 1);
            assert.equal((await bien(ana.cliente.from(tabla).delete().eq("usuario_id", ana.id).select())).length, 1);
        });
    }

    await caso("los datos inválidos se rechazan", async () => {
        const { cliente } = ana;
        await rechazado(cliente.from("perfiles").insert({ edad: 5 }), VALIDACION);
        await rechazado(cliente.from("perfiles").insert({ personas: 13 }), VALIDACION);
        await rechazado(cliente.from("perfiles").insert({ reparto: { proteinaPorKg: 9, grasasPct: 25 } }), VALIDACION);
        await rechazado(cliente.from("perfiles").insert({ reparto: {} }), VALIDACION);
        for (const alergias of [["kiwi"], [null], [""], ["otra:"], ["otra:a,b"], [`otra:${"a".repeat(41)}`], Array(30).fill("mani")]) await rechazado(cliente.from("perfiles").insert({ alergias }), VALIDACION);
        const comida = { semana: ESTA, dia: "lunes", franja: "cena", receta_id: "1" };
        const invalidas = [
            { dia: "feriado" }, { franja: "sobremesa" }, { receta_id: "<script>" }, { receta_id: "simple:Con Mayúscula" },
            // Un martes, y porciones que la app no ofrece
            { semana: "2026-12-29" }, { porciones: 0 }, { porciones: 1.2 }, { porciones: 12.5 }, { porciones: 13 }, { simple: { nombre: "x".repeat(600) } },
        ];
        for (const invalida of invalidas) await rechazado(cliente.from("plan").insert({ ...comida, ...invalida }), VALIDACION);
        await rechazado(cliente.from("compras").insert({ semana: "2026-12-29", clave: "x", estado: "marcada" }), VALIDACION);
        await rechazado(cliente.from("compras").insert({ semana: ESTA, clave: "x", estado: "otro" }), VALIDACION);
        for (const agregado of [{ nombre: "" }, { nombre: " Pan" }, { nombre: "x".repeat(61) }, { nombre: "x", estado: "falta" }, { nombre: "x", semana: "2026-12-29" }]) await rechazado(cliente.from("agregados").insert({ semana: ESTA, ...agregado }), VALIDACION);
        await rechazado(cliente.from("favoritos").insert({ receta_id: "1", receta: receta(2) }), VALIDACION);
        await rechazado(cliente.from("pesos").insert({ fecha: "2026-12-01", kg: 5 }), VALIDACION);
    });

    await caso("merienda, colaciones y cosas simples se aceptan, y cambiar solo las porciones no las borra", async () => {
        const banana = { nombre: "Banana", calorias: 105, proteinas: 1.3, grasas: 0.4, carbohidratos: 27 };
        const clave = { semana: ESTA, dia: "lunes", franja: "colaciones", receta_id: "simple:banana" };
        await bien(ana.cliente.from("plan").insert([{ ...clave, porciones: 0.5, simple: banana }, { ...clave, franja: "merienda", porciones: 12, simple: banana }]));
        await bien(ana.cliente.from("plan").upsert([{ ...clave, usuario_id: ana.id, porciones: 1.5 }], { onConflict: "usuario_id,semana,dia,franja,receta_id" }));
        const [fila] = await bien(ana.cliente.from("plan").select("porciones, simple").eq("franja", "colaciones"));
        assert.deepEqual(fila, { porciones: 1.5, simple: banana });
        await bien(ana.cliente.from("plan").delete().eq("usuario_id", ana.id));
    });

    const datos = {
        perfil: { sexo: "hombre", edad: 28, altura: 178, actividad: "moderada", meta: "bajar", reparto: null },
        personas: 2,
        perfil_omitido: false,
        alergias: ["lacteos", "mani", "otra:kiwi"],
        favoritos: [receta(663971), receta(716429)],
        plan: [
            { semana: PASADA, dia: "lunes", franja: "cena", receta_id: "663971", orden: 0, porciones: 1, simple: null },
            { semana: ESTA, dia: "lunes", franja: "cena", receta_id: "716429", orden: 1, porciones: 2, simple: null },
        ],
        compras: [{ semana: PASADA, clave: "garlic", estado: "marcada" }, { semana: ESTA, clave: "garlic", estado: "marcada" }],
        agregados: [{ semana: ESTA, nombre: "Papel higiénico", estado: "pendiente", orden: 0 }],
        pesos: [{ fecha: "2026-12-01", kg: 79.4 }, { fecha: "2026-12-20", kg: 78.5 }],
    };
    const contar = async (cliente) => {
        const cuentas = {};
        for (const tabla of Object.keys(TABLAS)) cuentas[tabla] = (await bien(cliente.from(tabla).select())).length;
        return cuentas;
    };
    const VACIA = { perfiles: 0, favoritos: 0, plan: 0, compras: 0, agregados: 0, pesos: 0 };
    const LLENA = { perfiles: 1, favoritos: 2, plan: 2, compras: 2, agregados: 1, pesos: 2 };

    await caso("importar_datos con un dato inválido al final no deja nada a medias", async () => {
        await rechazado(ana.cliente.rpc("importar_datos", { datos: { ...datos, pesos: [{ fecha: "2026-12-01", kg: 5 }] } }), VALIDACION);
        assert.deepEqual(await contar(ana.cliente), VACIA);
    });
    await caso("importar_datos sube todo, solo a la cuenta propia", async () => {
        await bien(ana.cliente.rpc("importar_datos", { datos }));
        assert.deepEqual(await contar(ana.cliente), LLENA);
        assert.deepEqual(await contar(beto.cliente), VACIA);
        const [perfil] = await bien(ana.cliente.from("perfiles").select());
        assert.equal(perfil.personas, 2);
        assert.equal(perfil.reparto, null);
        assert.deepEqual(perfil.alergias, datos.alergias);
        const favoritos = await bien(ana.cliente.from("favoritos").select().order("creado"));
        assert.deepEqual(favoritos.map(f => f.receta.id), [663971, 716429]);
    });
    await caso("importar_datos no pisa una cuenta con datos", async () => {
        const error = await rechazado(ana.cliente.rpc("importar_datos", { datos }), ERROR_DE_FUNCION);
        assert.equal(error.message, "cuenta_con_datos");
    });
    await caso("reemplazar_plan con un dato inválido o sin lista deja el plan como estaba", async () => {
        const { cliente } = ana;
        await rechazado(cliente.rpc("reemplazar_plan", { nuevo_plan: [{ semana: ESTA, dia: "feriado", franja: "cena", receta_id: "1", orden: 0 }], nuevas_compras: [] }), VALIDACION);
        await rechazado(cliente.rpc("reemplazar_plan", { nuevo_plan: null, nuevas_compras: [] }), ERROR_DE_FUNCION);
        assert.deepEqual(await contar(cliente), LLENA);
    });
    await caso("reemplazar_plan cambia solo las semanas que recibe, y solo las propias", async () => {
        await bien(beto.cliente.from("plan").insert({ semana: ESTA, dia: "martes", franja: "almuerzo", receta_id: "665781" }));
        const nuevo = [{ semana: ESTA, dia: "domingo", franja: "almuerzo", receta_id: "638693", orden: 0, porciones: 0.5, simple: null }];
        await bien(ana.cliente.rpc("reemplazar_plan", { nuevo_plan: nuevo, nuevas_compras: [] }));
        const plan = await bien(ana.cliente.from("plan").select("semana, dia, franja, receta_id, orden, porciones, simple").order("semana"));
        assert.deepEqual(plan, [datos.plan[0], ...nuevo]);
        assert.deepEqual(await bien(ana.cliente.from("compras").select("semana, clave, estado")), [datos.compras[0]]);
        assert.equal((await contar(beto.cliente)).plan, 1);
    });
    await caso("sin sesión no se usan las funciones", async () => {
        await rechazado(visita.rpc("importar_datos", { datos }), SIN_PERMISO);
        await rechazado(visita.rpc("reemplazar_plan", { nuevo_plan: [], nuevas_compras: [] }), SIN_PERMISO);
    });
    await caso("borrar la cuenta borra todos sus datos", async () => {
        await bien(admin.auth.admin.deleteUser(ana.id));
        idsCreados.splice(idsCreados.indexOf(ana.id), 1);
        for (const tabla of Object.keys(TABLAS)) {
            assert.deepEqual(await bien(admin.from(tabla).select().eq("usuario_id", ana.id)), [], tabla);
        }
    });
} catch (error) {
    fallas++;
    console.log(`FALLA la preparación: ${error.message}`);
} finally {
    for (const id of idsCreados) {
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) {
            fallas++;
            console.log(`FALLA no se pudo borrar el usuario de prueba ${id}: ${error.message}`);
        }
    }
}

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
