// Prueba la conversión entre localStorage y las tablas (src/lib/datosCuenta.js) y la
// sincronización (src/lib/sincronizar.js) con una cuenta simulada. Uso: node scripts/probar-cuenta.mjs
import assert from "node:assert/strict";
import { aplicarCambio, asignarOrdenes, diferencias, filasDesdeCuenta, filasDesdeLocal, localDesdeFilas, tieneDatos } from "../src/lib/datosCuenta.js";
import { crearSincronizador } from "../src/lib/sincronizar.js";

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
const DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const planVacio = () => Object.fromEntries(DIAS.map(dia => [dia, { desayuno: [], almuerzo: [], cena: [] }]));
const vacios = () => ({ favoritos: [], plan: planVacio(), marcadas: [], ocultas: [], personas: 1, perfil: null, perfilOmitido: false, pesos: [] });

function completos() {
    const datos = vacios();
    datos.favoritos = [receta(30), receta(10), receta(20)];
    datos.plan.lunes.cena = ["10", "30", "20"];
    datos.plan.domingo.desayuno = ["10"];
    datos.marcadas = ["huevo", "pollo, sin piel"];
    datos.ocultas = ["sal \"fina\""];
    datos.personas = 3;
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
    const { plan, favoritos } = localDesdeFilas(filasDesdeLocal(completos()));
    assert.equal(typeof plan.lunes.cena[0], "string");
    assert.equal(typeof favoritos[0].id, "number");
});

await caso("de una receta completa solo se guarda lo de la tarjeta", () => {
    const datos = vacios();
    datos.favoritos = [{ ...receta(1), instructions: "x".repeat(9000), extendedIngredients: [1, 2] }];
    assert.deepEqual(filasDesdeLocal(datos).favoritos[0].receta, receta(1));
});

await caso("cuenta nueva (sin fila de perfil) y propiedades en otro orden", () => {
    const nueva = filasDesdeCuenta({ perfiles: [], favoritos: [], plan: [], compras: [], pesos: [] });
    assert.deepEqual(localDesdeFilas(nueva), vacios());
    const filas = filasDesdeLocal(completos());
    const desordenadas = clonar(filas);
    desordenadas.perfiles[0].reparto = { grasasPct: 30, proteinaPorKg: 2 };
    desordenadas.favoritos[0].receta = Object.fromEntries(Object.entries(filas.favoritos[0].receta).reverse());
    assert.deepEqual(diferencias(filasDesdeCuenta(desordenadas), filas), []);
});

await caso("perfil incompleto en la cuenta: no se muestra ni se pisa", () => {
    const filas = { ...filasDesdeLocal(completos()), pesos: [] };
    const datos = localDesdeFilas(filas);
    assert.equal(datos.perfil, null);
    assert.deepEqual(diferencias(filas, filasDesdeLocal(datos, filas)), []);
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
    datos.plan.martes.cena = [datos.plan.lunes.cena.shift()];
    datos.marcadas = [];
    datos.ocultas.unshift("huevo");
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
    assert.equal(tieneDatos(filasDesdeLocal({ ...vacios(), marcadas: ["huevo"] })), true);
});

// ---------- Sincronización ----------

const esperar = () => new Promise(resolver => setTimeout(resolver, 5));

// Cuenta simulada; `demora` deja cambiar cosas mientras un pedido está en curso
function crearCuenta(datos = vacios()) {
    const cuenta = {
        filas: filasDesdeLocal(datos), guardados: [], sinRed: false, demora: null,
        async paso() {
            await (cuenta.demora ?? Promise.resolve());
            if (cuenta.sinRed) throw new Error("sin red");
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
        datos: () => localDesdeFilas(cuenta.filas),
    };
    return cuenta;
}

function crearDispositivo(nube, datos = vacios(), dueno = null) {
    const d = { datos: clonar(datos), dueno, traidos: 0, avisos: 0 };
    const copia = { leer: () => clonar(d.datos), escribir: nuevos => { d.datos = clonar(nuevos); }, dueno: () => d.dueno, cambiarDueno: id => { d.dueno = id; } };
    d.sinc = crearSincronizador({ nube, copia, alTraer: () => d.traidos++, alFallar: () => d.avisos++ });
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
        d.cambiar(datos => { datos.plan.lunes.cena.push(String(100 + i)); datos.plan.lunes.cena.sort(() => (i % 2 ? 1 : -1)); });
        if (i % 4 === 0) await esperar();
    }
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), d.datos);
});

await caso("sin conexión: el cambio vuelve atrás y avisa una sola vez", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    cuenta.sinRed = true;
    d.cambiar(datos => { datos.favoritos = []; });
    assert.equal(await d.sinc.terminar(), false);
    assert.deepEqual(d.datos, completos());
    assert.equal(d.avisos, 1);
    // Vuelve la conexión y se puede repetir
    cuenta.sinRed = false;
    d.cambiar(datos => { datos.favoritos = []; });
    assert.equal(await d.sinc.terminar(), true);
    assert.deepEqual(cuenta.datos().favoritos, []);
});

await caso("abrir sin conexión muestra la copia, sin aviso", async () => {
    const cuenta = crearCuenta(completos());
    cuenta.sinRed = true;
    const d = crearDispositivo(cuenta, completos(), "ana");
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    assert.deepEqual(d.datos, completos());
    assert.equal(d.avisos, 0);
    d.cambiar(datos => { datos.personas = 8; });
    await d.sinc.terminar();
    assert.equal(d.datos.personas, 3);
    assert.equal(d.avisos, 1);
});

await caso("si se guarda solo una parte, queda como la cuenta", async () => {
    const cuenta = crearCuenta(completos());
    const d = crearDispositivo(cuenta);
    d.sinc.conectar("ana");
    await d.sinc.terminar();
    cuenta.rechazar = "plan";
    d.cambiar(datos => { datos.favoritos.push(receta(40)); datos.plan.lunes.almuerzo.push("40"); });
    await d.sinc.terminar();
    assert.deepEqual(d.datos, cuenta.datos());
    assert.equal(d.datos.favoritos.length, 4);
    assert.deepEqual(d.datos.plan.lunes.almuerzo, []);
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
    d.datos = { ...vacios(), marcadas: ["de beto"] };
    d.dueno = "beto";
    d.sinc.refrescar();
    d.cambiar(datos => datos.marcadas.push("otra de beto"));
    await d.sinc.terminar();
    assert.deepEqual(cuenta.datos(), completos());
    assert.deepEqual(d.datos.marcadas, ["de beto", "otra de beto"]);
});

await caso("cambiar de cuenta con un pedido en curso descarta la respuesta vieja", async () => {
    const deAna = crearCuenta(completos());
    const deBeto = crearCuenta({ ...vacios(), marcadas: ["pan"] });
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
    assert.deepEqual(d.datos, { ...vacios(), marcadas: ["pan"] });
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

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
