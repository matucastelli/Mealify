// Prueba src/lib/nube.js contra el Supabase real: dos dispositivos con la misma cuenta.
// Crea un usuario de prueba (sin mandar mails) y lo borra al terminar.
// Uso: node scripts/probar-nube.mjs (necesita las claves de Supabase en .env)
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { claveIngrediente } from "../src/lib/ingredientes.js";
import { crearNube } from "../src/lib/nube.js";
import { diferencias, filasDesdeLocal, localDesdeFilas } from "../src/lib/datosCuenta.js";
import { sumarSemanas } from "../src/lib/semana.js";
import { crearPlanVacio } from "../src/lib/storage.js";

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

const receta = (id) => ({ id, title: `Receta ${id}`, image: `https://img/${id}.jpg`, imageType: "jpg", dishTypes: ["dinner"] });
const ESTA = "2026-12-28";
const PROXIMA = "2027-01-04";
const item = (id, porciones = 1) => ({ id, porciones });
const banana = { ...item("simple:banana", 2), simple: { nombre: "Banana", calorias: 105, proteinas: 1.3, grasas: 0.4, carbohidratos: 27 } };
let usuarioId;

try {
    const email = `prueba-nube-${randomUUID()}@example.com`;
    const password = `Aa1!${randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.equal(error, null, error?.message);
    usuarioId = data.user.id;

    async function abrirDispositivo() {
        const cliente = crearCliente(publicable);
        const { error } = await cliente.auth.signInWithPassword({ email, password });
        assert.equal(error, null, error?.message);
        return crearNube(cliente);
    }
    const compu = await abrirDispositivo();
    const celular = await abrirDispositivo();

    async function guardarTodo(nube, antes, datos) {
        for (const cambio of diferencias(antes, filasDesdeLocal(datos, antes))) await nube.guardar(usuarioId, cambio);
    }

    const vacia = await compu.traer(usuarioId);
    const nuevos = localDesdeFilas(vacia);
    await caso("subir a una cuenta vacía, no pisar una con datos y reemplazar solo una semana", async () => {
        nuevos.favoritos = [receta(2), receta(1)];
        nuevos.planes = { [ESTA]: crearPlanVacio(), [PROXIMA]: crearPlanVacio() };
        nuevos.planes[ESTA].lunes.cena = [item("2", 0.5), item("1")];
        nuevos.planes[PROXIMA].lunes.colaciones = [banana];
        nuevos.compras = { [ESTA]: { marcadas: ["pan 1\" corte"], ocultas: [] }, [PROXIMA]: { marcadas: ["huevo"], ocultas: [] } };
        nuevos.agregados = { [ESTA]: [{ nombre: "Papel \"doble\", 4 rollos", estado: "pendiente", orden: 0 }, { nombre: "Pan", estado: "marcada", orden: 1 }] };
        nuevos.personas = 2;
        nuevos.alergias = ["mani"];
        nuevos.pesos = [{ fecha: "2026-12-27", kg: 70.5 }];
        nuevos.perfil = { sexo: "hombre", edad: 40, altura: 180, peso: 70.5, actividad: "moderada", meta: "subir", reparto: { proteinaPorKg: 2, grasasPct: 30 } };
        await compu.importar(filasDesdeLocal(nuevos));
        assert.deepEqual(localDesdeFilas(await celular.traer(usuarioId)), nuevos);
        await assert.rejects(celular.importar(filasDesdeLocal(nuevos)), { message: "cuenta_con_datos" });
        nuevos.planes[ESTA].lunes.cena = [];
        nuevos.planes[ESTA].viernes.almuerzo = [item("3", 4)];
        nuevos.compras[ESTA] = { marcadas: [], ocultas: ["sal"], faltan: ["oil"] };
        const { plan, compras } = filasDesdeLocal({ ...nuevos, planes: { [ESTA]: nuevos.planes[ESTA] }, compras: { [ESTA]: nuevos.compras[ESTA] } });
        await celular.reemplazarPlan(plan, compras);
        assert.deepEqual(localDesdeFilas(await compu.traer(usuarioId)), nuevos);
    });
    // Se deja vacía otra vez para lo que sigue
    for (const tabla of ["favoritos", "plan", "compras", "agregados", "pesos"]) {
        const filas = (await compu.traer(usuarioId))[tabla];
        if (filas.length > 0) await compu.guardar(usuarioId, { tabla, accion: "sacar", filas });
    }
    await compu.guardar(usuarioId, { tabla: "perfiles", accion: "poner", filas: vacia.perfiles });

    const datos = localDesdeFilas(vacia);
    await caso("cuenta nueva: vacía", () => {
        assert.equal(datos.perfil, null);
        assert.equal(datos.personas, 1);
    });

    datos.favoritos = [receta(30), receta(10)];
    datos.planes = { [ESTA]: crearPlanVacio(), [PROXIMA]: crearPlanVacio() };
    datos.planes[ESTA].lunes.cena = [item("10"), item("30", 2), item("20")];
    datos.planes[ESTA].martes.cena = [item("10")];
    datos.planes[PROXIMA].lunes.cena = [item("10")];
    datos.compras = { [ESTA]: {
        marcadas: ["huevo", "pollo, sin piel", "queso (rallado)", "pan 1\" \\ corte"].sort(),
        ocultas: Array.from({ length: 120 }, (_, i) => `ingrediente ${String(i).padStart(3, "0")}`),
    } };
    datos.agregados = { [ESTA]: [{ nombre: "Papel", estado: "pendiente", orden: 0 }, { nombre: "Pan", estado: "pendiente", orden: 1 }] };
    datos.personas = 3;
    datos.alergias = ["gluten", "sesamo", "otra:ají molido", "otra:kiwi"];
    datos.pesos = [{ fecha: "2026-10-01", kg: 80 }, { fecha: "2026-11-01", kg: 78.5 }];
    datos.perfil = { sexo: "mujer", edad: 30, altura: 165, peso: 78.5, actividad: "ligera", meta: "bajar", reparto: { proteinaPorKg: 2.1, grasasPct: 30 } };

    await caso("lo que guarda un dispositivo lo trae igual el otro", async () => {
        await guardarTodo(compu, vacia, datos);
        assert.deepEqual(localDesdeFilas(await celular.traer(usuarioId)), datos);
    });

    await caso("mover, reordenar, borrar y cambiar", async () => {
        const antes = await celular.traer(usuarioId);
        // Se agrega una, se mueve otra y se cambian porciones a la vez: ninguna pierde las suyas
        datos.planes[ESTA].lunes.cena = [item("20"), item("30", 2), item("40", 2.5), item("10", 0.5)];
        datos.planes[ESTA].domingo.desayuno = [item("30")];
        datos.planes[ESTA].martes.cena = [];
        delete datos.planes[PROXIMA];
        datos.favoritos = [receta(10)];
        // Se tilda una cosa agregada a mano, se quita la otra y se suma una más
        datos.agregados[ESTA] = [{ nombre: "Papel", estado: "marcada", orden: 0 }, { nombre: "Velas", estado: "pendiente", orden: 2 }];
        datos.compras[ESTA] = { marcadas: [], ocultas: datos.compras[ESTA].ocultas.slice(0, 5) };
        datos.pesos = [{ fecha: "2026-10-01", kg: 80 }];
        datos.perfil = { ...datos.perfil, peso: 80, reparto: null };
        await guardarTodo(celular, antes, datos);
        assert.deepEqual(localDesdeFilas(await compu.traer(usuarioId)), datos);
    });

    await caso("dos dispositivos cambian cosas distintas del perfil: quedan las dos", async () => {
        const antes = await compu.traer(usuarioId);
        const base = localDesdeFilas(antes);
        await guardarTodo(compu, antes, { ...base, perfil: { ...base.perfil, meta: "subir" } });
        await guardarTodo(celular, antes, { ...base, alergias: [] });
        const { perfil, alergias } = localDesdeFilas(await compu.traer(usuarioId));
        assert.deepEqual([perfil.meta, alergias], ["subir", []]);
    });

    await caso("compras con nombres de antes: al traerlas se limpian también en la cuenta", async () => {
        const viejas = [{ semana: ESTA, clave: "extra virgin olive oil", estado: "marcada" }, { semana: ESTA, clave: "catsup", estado: "oculta" }];
        await compu.guardar(usuarioId, { tabla: "compras", accion: "poner", filas: viejas });
        await celular.traer(usuarioId);
        const { data } = await admin.from("compras").select("clave,estado").eq("usuario_id", usuarioId);
        const enCuenta = Object.fromEntries(data.map(fila => [fila.clave, fila.estado]));
        assert.equal(enCuenta["olive oil"], "marcada");
        assert.equal(enCuenta.ketchup, "oculta");
        assert.ok(data.every(fila => claveIngrediente(fila.clave) === fila.clave));
    });

    await caso("más de 1.000 filas llegan todas", async () => {
        const plan = Array.from({ length: 1100 }, (_, i) => ({ semana: sumarSemanas("2027-02-01", i % 50), dia: "lunes", franja: "cena", receta_id: String(1000 + i), orden: i, porciones: 1, simple: null }));
        const antes = (await compu.traer(usuarioId)).plan.length;
        await compu.guardar(usuarioId, { tabla: "plan", accion: "poner", filas: plan });
        const filas = (await celular.traer(usuarioId)).plan;
        assert.equal(filas.length, antes + 1100);
        assert.equal(new Set(filas.map(fila => fila.semana + fila.receta_id + fila.dia + fila.franja)).size, filas.length);
    });

    await caso("sin sesión, o a nombre de otro, da error (no una cuenta vacía)", async () => {
        const visita = crearNube(crearCliente(publicable));
        await assert.rejects(visita.traer(usuarioId), { codigo: "42501" });
        await assert.rejects(compu.guardar(randomUUID(), { tabla: "compras", accion: "poner", filas: [{ semana: ESTA, clave: "x", estado: "marcada" }] }), { codigo: "42501" });
    });
} catch (error) {
    fallas++;
    console.log(`FALLA al preparar la prueba: ${error.message}`);
} finally {
    if (usuarioId != null) {
        const { error } = await admin.auth.admin.deleteUser(usuarioId);
        console.log(error == null ? "Usuario de prueba borrado" : `OJO: no se pudo borrar el usuario de prueba ${usuarioId}: ${error.message}`);
    }
}

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
