// Prueba la conversión entre localStorage y las tablas (src/lib/datosCuenta.js), la
// sincronización (src/lib/sincronizar.js) y la migración al entrar (src/lib/migracion.js) con
// una cuenta simulada. Uso: node scripts/probar-cuenta.mjs
import assert from "node:assert/strict";
import { aplicarCambio, asignarOrdenes, diferencias, filasDesdeCuenta, filasDesdeLocal, limpiezaDeCompras, localDesdeFilas, tieneDatos } from "../src/lib/datosCuenta.js";
import { crearSincronizador } from "../src/lib/sincronizar.js";
import { crearMigrador, decidirMigracion, describirGuardado, describirPerdidas } from "../src/lib/migracion.js";
import { crearNube } from "../src/lib/nube.js";
import { crearPlanVacio } from "../src/lib/storage.js";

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

const clonar = (valor) => JSON.parse(JSON.stringify(valor));
const receta = (id) => ({ id, title: `Receta ${id}`, image: `https://img/${id}.jpg`, imageType: "jpg", dishTypes: ["dinner"] });
const PASADA = "2026-12-21";
const ESTA = "2026-12-28";
const PROXIMA = "2027-01-04";
const item = (id, porciones = 1) => ({ id, porciones });
const banana = { id: "simple:banana", porciones: 2, simple: { nombre: "Banana", calorias: 105, proteinas: 1.3, grasas: 0.4, carbohidratos: 27 } };
const vacios = () => ({ favoritos: [], planes: {}, compras: {}, agregados: {}, personas: 1, perfil: null, perfilOmitido: false, pesos: [], alergias: [] });

// Un plan con esas recetas: { lunes: { cena: ["10"] } }
function planCon(comidas) {
    const plan = crearPlanVacio();
    for (const [dia, franjas] of Object.entries(comidas)) {
        for (const [franja, ids] of Object.entries(franjas)) plan[dia][franja] = ids.map(id => typeof id === "string" ? item(id) : id);
    }
    return plan;
}

function completos() {
    const datos = vacios();
    datos.favoritos = [receta(30), receta(10), receta(20)];
    datos.planes[ESTA] = planCon({ lunes: { cena: ["10", item("30", 2), "20"] }, domingo: { desayuno: ["10"] } });
    datos.compras[ESTA] = { marcadas: ["huevo", "pollo, sin piel"], ocultas: ["sal \"fina\""] };
    datos.agregados[ESTA] = [{ nombre: "Papel \"doble\", 4 rollos", estado: "pendiente", orden: 0 }, { nombre: "Pan", estado: "marcada", orden: 1 }];
    datos.personas = 3;
    datos.alergias = ["lacteos", "mani"];
    datos.pesos = [{ fecha: "2026-10-01", kg: 80 }, { fecha: "2026-11-01", kg: 78.5 }];
    datos.perfil = { sexo: "mujer", edad: 30, altura: 165, peso: 78.5, actividad: "ligera", meta: "bajar", reparto: { proteinaPorKg: 2, grasasPct: 30 } };
    return datos;
}

// ---------- Conversión ----------

await caso("ida y vuelta de cada dato, sin cambiar la forma de localStorage", () => {
    assert.deepEqual(localDesdeFilas(filasDesdeLocal(completos())), completos());
    assert.deepEqual(localDesdeFilas(filasDesdeLocal(vacios())), vacios());
});

await caso("ids: string en el plan y número en favoritos", () => {
    const { planes, favoritos } = localDesdeFilas(filasDesdeLocal(completos()));
    assert.equal(typeof planes[ESTA].lunes.cena[0].id, "string");
    assert.equal(typeof favoritos[0].id, "number");
});

await caso("de una receta completa solo se guarda lo de la tarjeta", () => {
    const datos = vacios();
    datos.favoritos = [{ ...receta(1), instructions: "x".repeat(9000), extendedIngredients: [1, 2] }];
    assert.deepEqual(filasDesdeLocal(datos).favoritos[0].receta, receta(1));
});

await caso("cuenta nueva (sin fila de perfil) y propiedades en otro orden", () => {
    const nueva = filasDesdeCuenta({ perfiles: [], favoritos: [], plan: [], compras: [], agregados: [], pesos: [] });
    assert.deepEqual(localDesdeFilas(nueva), vacios());
    const filas = filasDesdeLocal(completos());
    const desordenadas = clonar(filas);
    desordenadas.perfiles[0].reparto = { grasasPct: 30, proteinaPorKg: 2 };
    desordenadas.perfiles[0].alergias = ["mani", "lacteos"];
    desordenadas.favoritos[0].receta = Object.fromEntries(Object.entries(filas.favoritos[0].receta).reverse());
    assert.deepEqual(diferencias(filasDesdeCuenta(desordenadas), filas), []);
});

await caso("compras guardadas con nombres de antes: se juntan y en la cuenta no queda la fila vieja", () => {
    const tablas = {
        ...filasDesdeLocal(vacios()),
        compras: [
            { semana: ESTA, clave: "catsup", estado: "marcada" },
            { semana: ESTA, clave: "extra virgin olive oil", estado: "oculta" },
            { semana: ESTA, clave: "huevo", estado: "marcada" },
            { semana: ESTA, clave: "olive oil", estado: "marcada" },
            { semana: PROXIMA, clave: "olive oil", estado: "marcada" },
            // Comprada gana sobre "falta", esté antes o después
            { semana: PROXIMA, clave: "sea salt", estado: "marcada" },
            { semana: PROXIMA, clave: "salt", estado: "falta" },
            { semana: PROXIMA, clave: "ground cumin", estado: "falta" },
        ],
    };
    const filas = filasDesdeCuenta(tablas);
    assert.deepEqual(localDesdeFilas(filas).compras, {
        [ESTA]: { marcadas: ["huevo", "ketchup"], ocultas: ["olive oil"] },
        // La misma compra en otra semana es otra
        [PROXIMA]: { marcadas: ["olive oil", "salt"], ocultas: [], faltan: ["cumin"] },
    });
    assert.deepEqual(localDesdeFilas(filasDesdeLocal({ ...vacios(), compras: localDesdeFilas(filas).compras })).compras, localDesdeFilas(filas).compras);

    const guardadas = limpiezaDeCompras(tablas).reduce(aplicarCambio, tablas).compras;
    const ordenadas = (compras) => [...compras].sort((a, b) => (a.semana + a.clave).localeCompare(b.semana + b.clave));
    assert.deepEqual(ordenadas(guardadas), ordenadas(filas.compras));
    assert.deepEqual(limpiezaDeCompras({ ...tablas, compras: guardadas }), []);
});

await caso("perfil incompleto en la cuenta: no se muestra ni se pisa", () => {
    const filas = { ...filasDesdeLocal(completos()), pesos: [] };
    const datos = localDesdeFilas(filas);
    assert.equal(datos.perfil, null);
    assert.deepEqual(diferencias(filas, filasDesdeLocal(datos, filas)), []);
});

await caso("alergias: se guardan solas, y sin perfil también", () => {
    const antes = filasDesdeLocal(completos());
    assert.deepEqual(diferencias(antes, filasDesdeLocal({ ...completos(), alergias: ["mani"] }, antes)), [{ tabla: "perfiles", accion: "poner", filas: [{ alergias: ["mani"] }] }]);
    const solas = { ...vacios(), alergias: ["soja"] };
    assert.deepEqual(localDesdeFilas(filasDesdeLocal(solas)), solas);
    assert.equal(tieneDatos(filasDesdeLocal(solas)), true);
});

await caso("un peso sin perfil se guarda y vuelve; borrar el único lo saca de la cuenta", () => {
    const conPeso = { ...vacios(), pesos: [{ fecha: "2026-12-30", kg: 70.5 }] };
    const filas = filasDesdeLocal(conPeso);
    assert.deepEqual(localDesdeFilas(filas), conPeso);
    assert.deepEqual(diferencias(filasDesdeLocal(vacios()), filas), [{ tabla: "pesos", accion: "poner", filas: [{ fecha: "2026-12-30", kg: 70.5 }] }]);
    assert.deepEqual(diferencias(filas, filasDesdeLocal(vacios(), filas)).map(({ tabla, accion }) => [tabla, accion]), [["pesos", "sacar"]]);
});

await caso("mover una receta cambia una sola fila", () => {
    const previos = new Map([["a", 0], ["b", 1], ["c", 2], ["d", 3]]);
    const cambiadas = (ids) => asignarOrdenes(ids, previos).filter((orden, i) => orden !== previos.get(ids[i])).length;
    assert.equal(cambiadas(["a", "b", "c", "d"]), 0);
    for (const ids of ["dabc", "bcda", "acbd", "abdc", "bacd"]) assert.equal(cambiadas([...ids]), 1, ids);
    assert.deepEqual(asignarOrdenes(["x", "a", "y", "z", "b"], previos).map(n => Math.round(n * 100) / 100), [-1, 0, 0.33, 0.67, 1]);
});

await caso("orden siempre creciente después de 500 movimientos al azar", () => {
    let ids = ["a", "b", "c", "d", "e"];
    let previos = new Map();
    let semilla = 7;
    const azar = (n) => (semilla = semilla * 16807 % 2147483647) % n;
    for (let i = 0; i < 500; i++) {
        const [id] = ids.splice(azar(5), 1);
        ids.splice(i % 3 === 0 ? azar(5) : 1, 0, id);
        const ordenes = asignarOrdenes(ids, previos);
        ordenes.forEach((orden, k) => assert.ok(k === 0 || orden > ordenes[k - 1], `movimiento ${i}`));
        previos = new Map(ids.map((id, k) => [id, ordenes[k]]));
    }
});

await caso("aplicar las diferencias lleva de unas filas a las otras", () => {
    const antes = filasDesdeLocal(completos());
    const datos = completos();
    datos.favoritos.splice(1, 1);
    datos.planes[ESTA].martes.cena = [datos.planes[ESTA].lunes.cena.shift()];
    datos.planes[PROXIMA] = planCon({ jueves: { colaciones: [banana] } });
    datos.compras[ESTA] = { marcadas: [], ocultas: ["huevo", ...datos.compras[ESTA].ocultas] };
    datos.perfil.meta = "subir";
    const despues = filasDesdeLocal(datos, antes);
    const cambios = diferencias(antes, despues);
    assert.deepEqual(localDesdeFilas(cambios.reduce(aplicarCambio, antes)), datos);
    // Del perfil viaja solo lo que cambió, y primero se pone y después se saca
    assert.deepEqual(cambios.find(cambio => cambio.tabla === "perfiles").filas, [{ meta: "subir" }]);
    assert.ok(cambios.findLastIndex(cambio => cambio.accion === "poner") < cambios.findIndex(cambio => cambio.accion === "sacar"));
});

await caso("personas y \"Ahora no\" no cuentan como datos", () => {
    assert.equal(tieneDatos(filasDesdeLocal({ ...vacios(), personas: 4, perfilOmitido: true })), false);
    assert.equal(tieneDatos(filasDesdeLocal({ ...vacios(), compras: { [ESTA]: { marcadas: ["huevo"], ocultas: [] } } })), true);
});

await caso("varias semanas, porciones y cosas simples: ida y vuelta", () => {
    const datos = completos();
    datos.planes = {
        [PASADA]: planCon({ lunes: { cena: ["10"] } }),
        [ESTA]: datos.planes[ESTA],
        [PROXIMA]: planCon({ lunes: { merienda: [item("7", 0.5)], colaciones: [banana] } }),
    };
    datos.compras[PROXIMA] = { marcadas: ["huevo"], ocultas: [] };
    const filas = filasDesdeLocal(datos);
    assert.deepEqual(localDesdeFilas(filas), datos);
    // jsonb devuelve las propiedades en otro orden
    const desordenadas = clonar(filas);
    desordenadas.plan.forEach(fila => { if (fila.simple) fila.simple = Object.fromEntries(Object.entries(fila.simple).reverse()); });
    assert.deepEqual(diferencias(filasDesdeCuenta(desordenadas), filas), []);
});

await caso("una comida que esta versión no conoce no se muestra ni se borra de la cuenta", () => {
    const filas = filasDesdeLocal(completos());
    filas.plan.push({ semana: ESTA, dia: "lunes", franja: "sobremesa", receta_id: "5", orden: 0, porciones: 1, simple: null });
    const datos = localDesdeFilas(filas);
    assert.deepEqual(datos, completos());
    assert.deepEqual(diferencias(filas, filasDesdeLocal(datos, filas)), []);
});

await caso("dos años de semanas se comparan rápido", () => {
    const datos = vacios();
    let ids = 0;
    for (let i = 0; i < 104; i++) {
        const semana = new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString().slice(0, 10);
        datos.planes[semana] = planCon(Object.fromEntries(["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]
            .map(dia => [dia, { desayuno: [String(++ids)], almuerzo: [String(++ids)], cena: [String(++ids)] }])));
    }
    const filas = filasDesdeLocal(datos);
    const inicio = performance.now();
    assert.deepEqual(diferencias(filas, filasDesdeLocal(datos, filas)), []);
    assert.ok(performance.now() - inicio < 250, `tardó ${Math.round(performance.now() - inicio)} ms`);
});

// ---------- Pedidos a Supabase ----------

// Cliente simulado con el límite de 1.000 filas por pedido
function crearCliente(tablas = {}) {
    const pedidos = [];
    function desde(tabla) {
        const consulta = { rango: [0, 999] };
        const respuesta = () => ({ data: consulta.datos ?? (tablas[tabla] ?? []).slice(consulta.rango[0], Math.min(consulta.rango[1], consulta.rango[0] + 999) + 1), error: null });
        Object.assign(consulta, {
            select: () => consulta, eq: () => consulta, order: () => consulta, retry: () => consulta, abortSignal: () => Promise.resolve(respuesta()),
            range(a, b) { consulta.rango = [a, b]; pedidos.push([tabla, a]); return consulta; },
            upsert(filas) { consulta.datos = []; pedidos.push(filas); return consulta; },
        });
        return consulta;
    }
    return { pedidos, from: desde };
}

await caso("más de 1.000 filas llegan todas", async () => {
    const plan = Array.from({ length: 2350 }, (_, i) => ({ semana: ESTA, dia: "lunes", franja: "cena", receta_id: String(i), orden: i, porciones: 1, simple: null }));
    const cliente = crearCliente({ plan });
    const filas = await crearNube(cliente).traer("ana");
    assert.equal(filas.plan.length, 2350);
    assert.deepEqual(cliente.pedidos.filter(([tabla]) => tabla === "plan").map(([, a]) => a), [0, 1000, 2000]);
});

await caso("sin respuesta o con una falla del servidor se espera; un rechazo no se reintenta", async () => {
    const conStatus = (status) => {
        const consulta = { delete: () => consulta, eq: () => consulta, in: () => consulta, upsert: () => consulta, abortSignal: async () => ({ data: null, error: { message: "x", code: "x" }, status }) };
        const [cambio] = diferencias(filasDesdeLocal(vacios()), filasDesdeLocal({ ...vacios(), favoritos: [receta(10)] }));
        return crearNube({ from: () => consulta }).guardar("ana", cambio).then(() => assert.fail(), error => Boolean(error.sinConexion));
    };
    assert.deepEqual(await Promise.all([0, 429, 500, 503].map(conStatus)), [true, true, true, true]);
    assert.deepEqual(await Promise.all([400, 401, 403, 409].map(conStatus)), [false, false, false, false]);
});

await caso("agregar una receta y mover otra a la vez no le borra las porciones a la que se movió", async () => {
    const antes = filasDesdeLocal(completos());
    const datos = completos();
    const cena = datos.planes[ESTA].lunes.cena;
    cena.unshift(cena.pop());
    datos.planes[ESTA].martes.cena.push(item("99", 3));
    const cliente = crearCliente();
    for (const cambio of diferencias(antes, filasDesdeLocal(datos, antes))) await crearNube(cliente).guardar("ana", cambio);
    assert.equal(cliente.pedidos.length, 2);
    assert.deepEqual(cliente.pedidos.map(filas => "porciones" in filas[0]).sort(), [false, true]);
    cliente.pedidos.forEach(filas => assert.equal(new Set(filas.map(fila => Object.keys(fila).sort().join())).size, 1));
});

// ---------- Sincronización ----------

const esperar = () => new Promise(resolver => setTimeout(resolver, 5));

// Cuenta simulada; `demora` deja cambiar cosas mientras un pedido está en curso
function crearCuenta(datos = vacios()) {
    const cuenta = {
        filas: filasDesdeLocal(datos), guardados: [], sinRed: false, demora: null,
        async paso() {
            await (cuenta.demora ?? Promise.resolve());
            if (cuenta.sinRed) throw Object.assign(new Error("sin red"), { sinConexion: true });
        },
        async traer() {
            await cuenta.paso();
            return clonar(cuenta.filas);
        },
        async guardar(_usuario, cambio) {
            await cuenta.paso();
            if (cuenta.rechazar === cambio.tabla) throw new Error("rechazado");
            cuenta.guardados.push(`${cambio.accion} ${cambio.tabla}`);
            cuenta.filas = aplicarCambio(cuenta.filas, clonar(cambio));
        },
        async importar(filas) {
            await cuenta.paso();
            if (tieneDatos(cuenta.filas)) throw new Error("cuenta_con_datos");
            cuenta.guardados.push("importar");
            cuenta.filas = clonar(filas);
        },
        async reemplazarPlan(plan, compras) {
            await cuenta.paso();
            cuenta.guardados.push("reemplazarPlan");
            // Como la función de la base: solo las semanas que vienen en el plan
            const semanas = plan.map(fila => fila.semana);
            const demas = (filas) => filas.filter(fila => !semanas.includes(fila.semana));
            cuenta.filas = { ...cuenta.filas, plan: [...demas(cuenta.filas.plan), ...clonar(plan)], compras: [...demas(cuenta.filas.compras), ...clonar(compras)] };
        },
        datos: () => localDesdeFilas(cuenta.filas),
    };
    return cuenta;
}

// `base`: lo que quedó anotado la última vez, si faltaba mandar algo
function crearDispositivo(nube, datos = vacios(), dueno = null, base = null) {
    const d = { datos: clonar(datos), dueno, base: clonar(base), danada: false, esperando: false, traidos: 0, avisos: 0 };
    const copia = { leer: () => clonar(d.datos), escribir: nuevos => { d.datos = clonar(nuevos); }, dueno: () => d.dueno, cambiarDueno: id => { d.dueno = id; }, danada: () => d.danada, leerBase: () => clonar(d.base), anotarBase: base => { d.base = clonar(base); } };
    d.sinc = crearSincronizador({ nube, copia, alTraer: () => d.traidos++, alFallar: () => d.avisos++, alEsperar: si => { d.esperando = si; } });
    d.subidas = 0;
    d.fallasMigracion = 0;
    d.pregunta = null;
    d.migrador = crearMigrador({
        nube, copia, sincronizador: d.sinc,
        alTraer: () => d.traidos++, alCambiar: pregunta => { d.pregunta = pregunta; }, alSubir: () => d.subidas++, alFallar: () => d.fallasMigracion++,
    });
    d.cambiar = (cambio) => { cambio(d.datos); d.sinc.cambiar(); };
    return d;
}

await caso("entrar en un dispositivo vacío trae la cuenta", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    assert.deepEqual(d.datos, completos());
    assert.equal(d.dueno, "ana");
    assert.deepEqual(cuenta.guardados, []);
});

await caso("cambios cruzados en dos dispositivos: quedan los dos", async () => {
    const cuenta = crearCuenta(completos());
    const a = crearDispositivo(cuenta);
    const b = crearDispositivo(cuenta);
    a.sinc.conectar("ana");
    b.sinc.conectar("ana");
    await Promise.all([a.sinc.terminar(), b.sinc.terminar()]);
    a.cambiar(datos => { datos.favoritos.push(receta(40)); datos.perfil.meta = "subir"; });
    b.cambiar(datos => { datos.favoritos.push(receta(50)); datos.perfil.edad = 31; });
    await Promise.all([a.sinc.terminar(), b.sinc.terminar()]);
    a.sinc.refrescar();
    b.sinc.refrescar();
    await Promise.all([a.sinc.terminar(), b.sinc.terminar()]);
    assert.deepEqual(a.datos, b.datos);
    assert.deepEqual(a.datos.favoritos.map(f => f.id), [30, 10, 20, 40, 50]);
    assert.deepEqual([a.datos.perfil.meta, a.datos.perfil.edad], ["subir", 31]);
});

await caso("lo que se cambia mientras llega la cuenta no se pierde", async () => {
    const cuenta = crearCuenta(completos());
    let soltar;
    cuenta.demora = new Promise(resolver => { soltar = resolver; });
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    d.cambiar(datos => datos.favoritos.push(receta(99)));
    soltar();
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos().favoritos.map(f => f.id), [30, 10, 20, 99]);
    assert.deepEqual(d.datos.favoritos.map(f => f.id), [30, 10, 20, 99]);
});

await caso("muchos cambios seguidos llegan completos y en orden", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    for (let i = 0; i < 20; i++) {
        d.cambiar(({ planes }) => { planes[ESTA].lunes.cena.push(item(String(100 + i))); planes[ESTA].lunes.cena.sort(() => (i % 2 ? 1 : -1)); });
        if (i % 4 === 0) await esperar();
    }
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), d.datos);
});

await caso("si la cuenta rechaza un cambio, vuelve atrás y avisa una sola vez", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    cuenta.rechazar = "favoritos";
    d.cambiar(datos => { datos.favoritos = []; });
    assert.equal(await d.sinc.terminar(), false);
    assert.deepEqual(d.datos, completos());
    assert.equal(d.avisos, 1);
    assert.equal(d.base, null);
    assert.equal(d.esperando, false);
    // Se puede repetir
    cuenta.rechazar = null;
    d.cambiar(datos => { datos.favoritos = []; });
    assert.equal(await d.sinc.terminar(), true);
    assert.deepEqual(cuenta.datos().favoritos, []);
});

await caso("sin conexión: los cambios quedan y se mandan cuando vuelve", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    cuenta.sinRed = true;
    d.cambiar(datos => { datos.favoritos = []; });
    assert.equal(await d.sinc.terminar(), false);
    d.cambiar(datos => { datos.personas = 5; });
    await d.sinc.terminar();
    assert.deepEqual(d.datos, { ...completos(), favoritos: [], personas: 5 });
    assert.deepEqual([d.avisos, d.esperando, d.sinc.faltaMandar()], [0, true, true]);
    assert.deepEqual(cuenta.datos(), completos());
    cuenta.sinRed = false;
    d.sinc.refrescar();
    assert.equal(await d.sinc.terminar(), true);
    assert.deepEqual(cuenta.datos(), { ...completos(), favoritos: [], personas: 5 });
    assert.deepEqual([d.datos.personas, d.esperando, d.sinc.faltaMandar(), d.base], [5, false, false, null]);
});

await caso("sin conexión y se cierra la app: al abrirla se manda lo que faltaba, sin pisar lo de otro dispositivo", async () => {
    const cuenta = crearCuenta(completos());
    const antes = crearDispositivo(cuenta);
    antes.sinc.conectar("ana");
    await antes.sinc.terminar();
    cuenta.sinRed = true;
    antes.cambiar(datos => { datos.planes[ESTA].martes.cena.push(item("99", 2)); datos.favoritos.shift(); });
    // Se cierra antes de saber que no llegó
    const guardado = clonar([antes.datos, antes.base]);

    // Se abre otra vez sin conexión, se cambia algo más y se vuelve a cerrar
    const enElMedio = crearDispositivo(cuenta, guardado[0], "ana", guardado[1]);
    enElMedio.sinc.conectar("ana");
    await enElMedio.sinc.terminar();
    assert.deepEqual([enElMedio.datos, enElMedio.sinc.faltaMandar()], [guardado[0], true]);
    enElMedio.cambiar(datos => { datos.compras[ESTA].marcadas.push("ajo"); });
    await enElMedio.sinc.terminar();

    // Mientras tanto, en otro dispositivo
    cuenta.sinRed = false;
    const otro = crearDispositivo(cuenta);
    otro.sinc.conectar("ana");
    await otro.sinc.terminar();
    otro.cambiar(datos => { datos.personas = 7; datos.favoritos.push(receta(60)); });
    await otro.sinc.terminar();

    const d = crearDispositivo(cuenta, enElMedio.datos, "ana", enElMedio.base);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    assert.deepEqual(d.datos, cuenta.datos());
    assert.deepEqual(d.datos.favoritos.map(f => f.id), [10, 20, 60]);
    assert.deepEqual(d.datos.planes[ESTA].martes.cena, [item("99", 2)]);
    assert.deepEqual(d.datos.compras[ESTA].marcadas, ["ajo", "huevo", "pollo, sin piel"]);
    assert.equal(d.datos.personas, 7);
    assert.deepEqual([d.base, d.esperando, d.avisos], [null, false, 0]);
});

await caso("se corta en el medio de un guardado: se manda lo que falta", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    const guardar = cuenta.guardar;
    cuenta.guardar = async (...datos) => { await guardar(...datos); cuenta.sinRed = true; };
    d.cambiar(datos => { datos.favoritos.push(receta(40)); datos.pesos.pop(); datos.perfil.peso = 80; datos.personas = 2; });
    assert.equal(await d.sinc.terminar(), false);
    assert.equal(cuenta.guardados.length, 1);
    cuenta.guardar = guardar;
    cuenta.sinRed = false;
    d.sinc.refrescar();
    assert.equal(await d.sinc.terminar(), true);
    assert.deepEqual(cuenta.datos(), d.datos);
    assert.deepEqual([d.datos.favoritos.length, d.datos.pesos.length, d.datos.personas], [4, 1, 2]);
});

await caso("lo anotado no se usa si es de otra cuenta, si la copia está dañada o si no sirve", async () => {
    const vieja = { usuarioId: "ana", filas: filasDesdeLocal(completos()) };
    for (const [base, danada] of [[{ ...vieja, usuarioId: "beto" }, false], [vieja, true], [{ usuarioId: "ana", filas: { plan: 3 } }, false], [{ usuarioId: "ana" }, false]]) {
        const cuenta = crearCuenta(completos());
        const d = crearDispositivo(cuenta, vacios(), "ana", base);
        d.danada = danada;
        d.sinc.conectar("ana");
        await d.sinc.terminar();
        assert.deepEqual(cuenta.datos(), completos());
        assert.deepEqual(d.datos, completos());
    }
    // Anotada por una versión que no tenía una tabla
    const { agregados, ...sinAgregados } = filasDesdeLocal(completos());
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta, { ...completos(), personas: 4 }, "ana", { usuarioId: "ana", filas: sinAgregados });
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), { ...completos(), personas: 4 });
    assert.equal(agregados.length, 2);
});

await caso("abrir sin conexión muestra la copia, y lo que se cambia se manda después", async () => {
    const cuenta = crearCuenta(completos());
    cuenta.sinRed = true;
    const d = crearDispositivo(cuenta, completos(), "ana");
    d.sinc.conectar("ana");
    assert.equal(await d.sinc.terminar(), true);
    assert.deepEqual(d.datos, completos());
    assert.deepEqual([d.avisos, d.esperando, d.sinc.faltaMandar()], [0, true, false]);
    d.cambiar(datos => { datos.personas = 8; });
    await d.sinc.terminar();
    assert.equal(d.datos.personas, 8);
    cuenta.sinRed = false;
    d.sinc.refrescar();
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), { ...completos(), personas: 8 });
    assert.deepEqual([d.avisos, d.esperando], [0, false]);
});

await caso("si se guarda solo una parte, queda como la cuenta", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    cuenta.rechazar = "plan";
    d.cambiar(datos => { datos.favoritos.push(receta(40)); datos.planes[ESTA].lunes.almuerzo.push(item("40")); });
    await d.sinc.terminar();
    assert.deepEqual(d.datos, cuenta.datos());
    assert.equal(d.datos.favoritos.length, 4);
    assert.deepEqual(d.datos.planes[ESTA].lunes.almuerzo, []);
});

await caso("una copia borrada por otra pestaña no vacía la cuenta", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    d.datos = vacios();
    d.dueno = null;
    d.cambiar(datos => datos.favoritos.push(receta(77)));
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), completos());
    assert.deepEqual(d.datos, completos());
    assert.equal(d.avisos, 1);
});

await caso("copia borrada y sin sesión: no se vuelve a escribir nada personal", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    cuenta.sinRed = true;
    d.datos = vacios();
    d.dueno = null;
    d.cambiar(datos => { datos.personas = 5; });
    await d.sinc.terminar();
    assert.equal(d.datos.perfil, null);
    assert.deepEqual(d.datos.favoritos, []);
});

await caso("si otra pestaña entró con otra cuenta, no se mezclan los datos", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    d.datos = { ...vacios(), compras: { [ESTA]: { marcadas: ["de beto"], ocultas: [] } } };
    d.dueno = "beto";
    d.sinc.refrescar();
    d.cambiar(datos => datos.compras[ESTA].marcadas.push("otra de beto"));
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), completos());
    assert.deepEqual(d.datos.compras[ESTA].marcadas, ["de beto", "otra de beto"]);
});

await caso("cambiar de cuenta con un pedido en curso descarta la respuesta vieja", async () => {
    const deAna = crearCuenta(completos());
    const deBeto = crearCuenta({ ...vacios(), compras: { [ESTA]: { marcadas: ["pan"], ocultas: [] } } });
    let soltar;
    deAna.demora = new Promise(resolver => { soltar = resolver; });
    const cuentas = { ana: deAna, beto: deBeto };
    const nube = { traer: id => cuentas[id].traer(), guardar: (id, cambio) => cuentas[id].guardar(id, cambio) };
    const d = crearDispositivo(nube);
    d.sinc.conectar("ana");
    d.sinc.desconectar();
    d.sinc.conectar("beto");
    soltar();
    await d.sinc.terminar();
    await esperar();
    assert.deepEqual(d.datos, { ...vacios(), compras: { [ESTA]: { marcadas: ["pan"], ocultas: [] } } });
    assert.equal(d.dueno, "beto");
});

await caso("si no cambió nada no se vuelve a dibujar", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta, completos(), "ana");
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    d.sinc.refrescar();
    await d.sinc.terminar();
    assert.equal(d.traidos, 0);
});

// ---------- Migración ----------

// Otra cuenta con todo distinto a `completos`
function deLaCuenta() {
    const datos = vacios();
    datos.favoritos = [receta(30), receta(70)];
    datos.planes[ESTA] = planCon({ martes: { almuerzo: ["70"] } });
    datos.compras[ESTA] = { marcadas: ["arroz"], ocultas: [] };
    datos.pesos = [{ fecha: "2026-10-01", kg: 82 }];
    datos.perfil = { ...completos().perfil, peso: 82, reparto: null };
    return datos;
}

// Los de la cuenta primero y después los que solo estaban en el dispositivo
const sumados = () => [receta(30), receta(70), receta(10), receta(20)];

const decidir = (dispositivo, cuenta) => decidirMigracion(filasDesdeLocal(dispositivo), filasDesdeLocal(cuenta));

await caso("qué hacer según lo que hay de cada lado", () => {
    assert.equal(decidir(vacios(), completos()).accion, "cargar");
    assert.equal(decidir(completos(), vacios()).accion, "subir");
    assert.equal(decidir(completos(), { ...vacios(), personas: 4, perfilOmitido: true }).accion, "subir");
    assert.equal(decidir(completos(), completos()).accion, "cargar");
    assert.deepEqual(decidir(completos(), deLaCuenta()), {
        accion: "preguntar",
        planes: { cuenta: { recetas: 1, simples: 0, semanas: 1, dias: "martes" }, dispositivo: { recetas: 4, simples: 0, semanas: 1, dias: "lunes y domingo" } },
        // Los favoritos se suman: no se pierde ninguno
        perdidas: { pesos: 2, perfil: true, compras: 3 },
    });
    const conOtrosFavoritos = { ...completos(), favoritos: [receta(30), receta(70)] };
    assert.equal(decidir(conOtrosFavoritos, completos()).accion, "cargar");
});

await caso("sin semanas distintas no hay plan para elegir: solo informa", () => {
    assert.equal(decidir({ ...completos(), planes: {} }, deLaCuenta()).planes, null);
    assert.equal(decidir({ ...completos(), planes: deLaCuenta().planes }, deLaCuenta()).planes, null);
    // La cuenta no tiene plan esa semana: el del dispositivo se suma, con lo tildado
    const conCuentaSinPlan = decidir(completos(), { ...deLaCuenta(), planes: {}, compras: {} });
    assert.equal(conCuentaSinPlan.planes, null);
    assert.equal(conCuentaSinPlan.perdidas.compras, 0);
});

await caso("alergias: al entrar se juntan las de los dos lados, sin perder ninguna", async () => {
    for (const [enDispositivo, enCuenta, juntas] of [
        [["mani"], ["gluten"], ["gluten", "mani"]],
        [["mani"], [], ["mani"]],
        [[], ["gluten"], ["gluten"]],
        [["gluten"], ["gluten", "soja"], ["gluten", "soja"]],
        [["mani", "otra:kiwi"], ["otra:apio", "otra:kiwi"], ["mani", "otra:apio", "otra:kiwi"]],
    ]) {
        const cuenta = crearCuenta({ ...vacios(), favoritos: [receta(1)], alergias: enCuenta });
        const d = crearDispositivo(cuenta, { ...vacios(), favoritos: [receta(1)], alergias: enDispositivo });
        await d.migrador.empezar("ana");
        await d.sinc.terminar();
        assert.deepEqual([d.pregunta, d.datos.alergias, cuenta.datos().alergias], [null, juntas, juntas]);
    }
    // También si hay que elegir un plan, con cualquiera de los dos
    for (const plan of ["cuenta", "dispositivo"]) {
        const cuenta = crearCuenta({ ...deLaCuenta(), alergias: ["gluten"] });
        const d = crearDispositivo(cuenta, completos());
        await d.migrador.empezar("ana");
        await d.migrador.elegir(plan);
        await d.sinc.terminar();
        assert.deepEqual([d.datos.alergias, cuenta.datos().alergias], [["gluten", "lacteos", "mani"], ["gluten", "lacteos", "mani"]]);
    }
});

await caso("semanas que están en un solo lado: se suman sin preguntar", async () => {
    const enCuenta = { ...vacios(), planes: { [PASADA]: planCon({ lunes: { cena: ["1"] } }) }, compras: { [PASADA]: { marcadas: ["pan"], ocultas: [] } } };
    const enDispositivo = { ...vacios(), planes: { [PROXIMA]: planCon({ martes: { cena: ["2"] } }) }, compras: { [PROXIMA]: { marcadas: ["arroz"], ocultas: [] } } };
    const cuenta = crearCuenta(enCuenta);
    const d = crearDispositivo(cuenta, enDispositivo);
    await d.migrador.empezar("ana");
    await d.sinc.terminar();
    const esperado = { ...vacios(), planes: { ...enCuenta.planes, ...enDispositivo.planes }, compras: { ...enCuenta.compras, ...enDispositivo.compras } };
    assert.deepEqual([d.pregunta, d.subidas, d.datos, cuenta.datos()], [null, 1, esperado, esperado]);
});

await caso("elegir el plan del dispositivo no toca las semanas que tiene solo la cuenta", async () => {
    const pasada = planCon({ lunes: { cena: ["1"] } });
    const [dePlan, deDispositivo] = [planCon({ lunes: { cena: ["2"] } }), planCon({ lunes: { cena: ["3"] }, martes: { cena: ["3"] } })];
    const cuenta = crearCuenta({ ...vacios(), planes: { [PASADA]: pasada, [ESTA]: dePlan, [PROXIMA]: dePlan }, compras: { [PASADA]: { marcadas: ["pan"], ocultas: [] }, [ESTA]: { marcadas: ["arroz"], ocultas: [] } } });
    const d = crearDispositivo(cuenta, { ...vacios(), planes: { [ESTA]: deDispositivo, [PROXIMA]: deDispositivo } });
    await d.migrador.empezar("ana");
    assert.deepEqual(d.pregunta.planes, { cuenta: { recetas: 2, simples: 0, semanas: 2, dias: "" }, dispositivo: { recetas: 4, simples: 0, semanas: 2, dias: "" } });
    await d.migrador.elegir("dispositivo");
    await d.sinc.terminar();
    const esperado = { ...vacios(), planes: { [PASADA]: pasada, [ESTA]: deDispositivo, [PROXIMA]: deDispositivo }, compras: { [PASADA]: { marcadas: ["pan"], ocultas: [] } } };
    assert.deepEqual([d.datos, cuenta.datos()], [esperado, esperado]);
});

await caso("días y pérdidas en palabras", () => {
    const dias = (...lista) => {
        const datos = completos();
        datos.planes[ESTA] = planCon(Object.fromEntries(lista.map(dia => [dia, { cena: ["1"] }])));
        return decidir(datos, deLaCuenta()).planes.dispositivo.dias;
    };
    assert.equal(dias("lunes", "martes", "miercoles", "jueves"), "lunes a jueves");
    assert.equal(dias("lunes", "martes"), "lunes y martes");
    assert.equal(dias("lunes", "miercoles", "viernes"), "lunes, miércoles y viernes");
    assert.equal(dias("sabado"), "sábado");
    const perdidas = { pesos: 1, perfil: true, compras: 2 };
    assert.equal(describirPerdidas(perdidas, "cuenta"), "1 registro de peso, tu perfil y 2 cambios en tus listas de compras");
    assert.equal(describirPerdidas(perdidas, "dispositivo"), "1 registro de peso y tu perfil");
    assert.equal(describirPerdidas({ pesos: 0, perfil: false, compras: 0 }, "cuenta"), "");
});

await caso("lo guardado en el dispositivo, en palabras", () => {
    // Los favoritos solos siempre se suman: no hay nada que avisar
    const siYaTiene = " Si ya tiene datos, te avisamos antes de borrar algo.";
    assert.equal(describirGuardado(vacios()), "");
    assert.equal(describirGuardado({ ...vacios(), alergias: ["mani"] }), "Tenés tus alergias guardadas acá. Entrá y las pasamos a tu cuenta.");
    assert.equal(describirGuardado(completos()), `Tenés 3 favoritos, un plan, 2 registros de peso, tu perfil y tus alergias guardados acá. Entrá y los pasamos a tu cuenta.${siYaTiene}`);
    assert.equal(describirGuardado({ ...vacios(), planes: completos().planes }), `Tenés un plan guardado acá. Entrá y lo pasamos a tu cuenta.${siYaTiene}`);
    assert.equal(describirGuardado({ ...vacios(), favoritos: [receta(1)] }), "Tenés 1 favorito guardado acá. Entrá y lo pasamos a tu cuenta.");
    assert.equal(describirGuardado({ ...vacios(), favoritos: [receta(1), receta(2)] }), "Tenés 2 favoritos guardados acá. Entrá y los pasamos a tu cuenta.");
});

await caso("avisa que la cuenta cargó recién cuando llegó, y una vez por conexión", async () => {
    const cuenta = crearCuenta(completos());
    const cargas = [];
    const copia = { leer: () => copia.datos, escribir: datos => { copia.datos = datos; }, dueno: () => copia.de, cambiarDueno: id => { copia.de = id; }, danada: () => false, leerBase: () => null, anotarBase: () => {}, datos: vacios(), de: null };
    const sinc = crearSincronizador({
        nube: cuenta, copia, alTraer() {}, alFallar() {},
        // Al avisar, la copia ya tiene el perfil: si no, se ofrecería la bienvenida de más
        alCargar: id => cargas.push([id, copia.datos.perfil?.sexo]),
    });
    cuenta.sinRed = true;
    sinc.conectar("ana");
    await sinc.terminar();
    assert.deepEqual(cargas, []);
    cuenta.sinRed = false;
    sinc.refrescar();
    await sinc.terminar();
    sinc.refrescar();
    await sinc.terminar();
    assert.deepEqual(cargas, [["ana", completos().perfil.sexo]]);
    sinc.desconectar();
    sinc.conectar("ana");
    await sinc.terminar();
    assert.equal(cargas.length, 2);
});

await caso("cuenta vacía: sube todo y sigue sincronizando", async () => {
    const cuenta = crearCuenta();
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), completos());
    assert.deepEqual([d.subidas, d.pregunta, d.dueno], [1, null, "ana"]);
    d.cambiar(datos => { datos.personas = 9; });
    await d.sinc.terminar();
    assert.equal(cuenta.datos().personas, 9);
});

await caso("lo que se cambia mientras se sube también llega", async () => {
    const cuenta = crearCuenta();
    let soltar;
    const d = crearDispositivo(cuenta, completos());
    const importar = cuenta.importar;
    cuenta.importar = async (filas) => {
        await new Promise(resolver => { soltar = resolver; });
        return importar(filas);
    };
    const tarea = d.migrador.empezar("ana");
    await esperar();
    d.cambiar(datos => datos.favoritos.push(receta(99)));
    soltar();
    await tarea;
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos().favoritos.map(f => f.id), [30, 10, 20, 99]);
});

await caso("corte de red al subir: no se pierde nada y se puede reintentar", async () => {
    const cuenta = crearCuenta();
    cuenta.sinRed = true;
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    assert.deepEqual([d.datos, d.dueno, d.fallasMigracion], [completos(), null, 1]);
    cuenta.sinRed = false;
    await d.migrador.reintentar();
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), completos());
});

await caso("seguir con el plan de la cuenta", async () => {
    const cuenta = crearCuenta(deLaCuenta());
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    assert.equal(d.pregunta.accion, "preguntar");
    // Hasta responder no cambia nada
    assert.deepEqual([d.datos, d.dueno], [completos(), null]);
    await d.migrador.elegir("cuenta");
    await d.sinc.terminar();
    const esperado = { ...deLaCuenta(), favoritos: sumados(), alergias: completos().alergias, agregados: completos().agregados };
    assert.deepEqual([d.datos, cuenta.datos()], [esperado, esperado]);
    assert.deepEqual([d.pregunta, d.dueno, cuenta.guardados], [null, "ana", ["poner perfiles", "poner favoritos", "poner agregados"]]);
});

await caso("seguir con el plan del dispositivo: viaja con sus compras y el resto es de la cuenta", async () => {
    const cuenta = crearCuenta(deLaCuenta());
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    await d.migrador.elegir("dispositivo");
    await d.sinc.terminar();
    const { planes, compras, agregados } = completos();
    const esperado = { ...deLaCuenta(), favoritos: sumados(), alergias: completos().alergias, planes, compras, agregados };
    assert.deepEqual([d.datos, cuenta.datos()], [esperado, esperado]);
    assert.deepEqual(cuenta.guardados, ["poner perfiles", "poner favoritos", "poner agregados", "reemplazarPlan"]);
});

await caso("si solo difieren los favoritos se suman sin preguntar", async () => {
    const cuenta = crearCuenta({ ...completos(), favoritos: [receta(30), receta(70)] });
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    await d.sinc.terminar();
    assert.deepEqual([d.pregunta, d.dueno, d.subidas], [null, "ana", 1]);
    assert.deepEqual([d.datos.favoritos, cuenta.datos().favoritos], [sumados(), sumados()]);
});

await caso("corte de red al sumar los favoritos: siguen en el dispositivo y se puede reintentar", async () => {
    const cuenta = crearCuenta({ ...completos(), favoritos: [receta(70)] });
    cuenta.rechazar = "favoritos";
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    assert.deepEqual([d.datos, d.dueno, d.fallasMigracion], [completos(), null, 1]);
    cuenta.rechazar = null;
    await d.migrador.reintentar();
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos().favoritos.map(f => f.id), [70, 30, 10, 20]);
    assert.deepEqual(d.datos, cuenta.datos());
});

await caso("un favorito tocado mientras se suman los demás también llega", async () => {
    const cuenta = crearCuenta({ ...completos(), favoritos: [receta(30), receta(70)] });
    const d = crearDispositivo(cuenta, completos());
    const guardar = cuenta.guardar;
    let soltar;
    cuenta.guardar = async (...datos) => {
        await new Promise(resolver => { soltar = resolver; });
        cuenta.guardar = guardar;
        return guardar(...datos);
    };
    const tarea = d.migrador.empezar("ana");
    await esperar();
    d.cambiar(datos => datos.favoritos.push(receta(99)));
    soltar();
    await tarea;
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos().favoritos.map(f => f.id), [30, 70, 10, 20, 99]);
    assert.deepEqual(d.datos, cuenta.datos());
});

await caso("corte de red al elegir: la ventana sigue abierta y nada se borra", async () => {
    const cuenta = crearCuenta(deLaCuenta());
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    cuenta.sinRed = true;
    await assert.rejects(d.migrador.elegir("dispositivo"));
    assert.deepEqual([d.datos, d.dueno, cuenta.datos()], [completos(), null, deLaCuenta()]);
    assert.notEqual(d.pregunta, null);
    cuenta.sinRed = false;
    await d.migrador.elegir("dispositivo");
    assert.equal(d.dueno, "ana");
});

await caso("cancelar deja los datos del dispositivo y la cuenta como estaban", async () => {
    const cuenta = crearCuenta(deLaCuenta());
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    d.migrador.cancelar();
    await d.migrador.elegir("cuenta");
    assert.deepEqual([d.datos, d.dueno, d.pregunta, cuenta.datos()], [completos(), null, null, deLaCuenta()]);
});

await caso("si otro dispositivo cargó la cuenta en el medio, pregunta en vez de pisarla", async () => {
    const cuenta = crearCuenta();
    const importar = cuenta.importar;
    cuenta.importar = async (filas) => {
        cuenta.filas = filasDesdeLocal(deLaCuenta());
        return importar(filas);
    };
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    assert.equal(d.pregunta.accion, "preguntar");
    assert.deepEqual(cuenta.datos(), deLaCuenta());
});

await caso("si otra pestaña ya respondió, la ventana se cierra sola", async () => {
    const cuenta = crearCuenta(deLaCuenta());
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    d.datos = deLaCuenta();
    d.dueno = "ana";
    d.migrador.revisar();
    await d.sinc.terminar();
    assert.deepEqual([d.pregunta, d.sinc.conectadaA(), d.datos], [null, "ana", deLaCuenta()]);
});

await caso("lo agregado a mano: tildarlo cambia solo su estado, y al entrar se suma sin pisar el de la cuenta", () => {
    const antes = filasDesdeLocal(completos());
    const datos = completos();
    datos.agregados[ESTA][0].estado = "marcada";
    assert.deepEqual(diferencias(antes, filasDesdeLocal(datos, antes)), [{ tabla: "agregados", accion: "poner", filas: [{ semana: ESTA, nombre: datos.agregados[ESTA][0].nombre, estado: "marcada" }] }]);
    const dispositivo = vacios();
    dispositivo.agregados[ESTA] = [{ nombre: "Pan", estado: "pendiente", orden: 0 }, { nombre: "Detergente", estado: "pendiente", orden: 1 }];
    assert.equal(tieneDatos(filasDesdeLocal(dispositivo)), true);
    assert.equal(decidirMigracion(filasDesdeLocal(dispositivo), antes).accion, "cargar");
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
