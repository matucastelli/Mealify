// Prueba la conversión entre localStorage y las tablas (src/lib/datosCuenta.js), la
// sincronización (src/lib/sincronizar.js) y la migración al entrar (src/lib/migracion.js) con
// una cuenta simulada. Uso: node scripts/probar-cuenta.mjs
import assert from "node:assert/strict";
import { aplicarCambio, asignarOrdenes, diferencias, filasDesdeCuenta, filasDesdeLocal, limpiezaDeCompras, localDesdeFilas, tieneDatos } from "../src/lib/datosCuenta.js";
import { crearSincronizador } from "../src/lib/sincronizar.js";
import { crearMigrador, decidirMigracion, describirGuardado, describirPerdidas } from "../src/lib/migracion.js";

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

await caso("compras guardadas con nombres de antes: se juntan y en la cuenta no queda la fila vieja", () => {
    const tablas = {
        ...filasDesdeLocal(vacios()),
        compras: [
            { clave: "catsup", estado: "marcada" },
            { clave: "extra virgin olive oil", estado: "oculta" },
            { clave: "huevo", estado: "marcada" },
            { clave: "olive oil", estado: "marcada" },
        ],
    };
    const filas = filasDesdeCuenta(tablas);
    const { marcadas, ocultas } = localDesdeFilas(filas);
    assert.deepEqual({ marcadas, ocultas }, { marcadas: ["huevo", "ketchup"], ocultas: ["olive oil"] });

    const guardadas = limpiezaDeCompras(tablas).reduce(aplicarCambio, tablas).compras;
    const ordenadas = (compras) => [...compras].sort((a, b) => a.clave.localeCompare(b.clave));
    assert.deepEqual(ordenadas(guardadas), ordenadas(filas.compras));
    assert.deepEqual(limpiezaDeCompras({ ...tablas, compras: guardadas }), []);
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
        async importar(filas) {
            await cuenta.paso();
            if (tieneDatos(cuenta.filas)) throw new Error("cuenta_con_datos");
            cuenta.guardados.push("importar");
            cuenta.filas = clonar(filas);
        },
        async reemplazarPlan(plan, compras) {
            await cuenta.paso();
            cuenta.guardados.push("reemplazarPlan");
            cuenta.filas = { ...cuenta.filas, plan: clonar(plan), compras: clonar(compras) };
        },
        datos: () => localDesdeFilas(cuenta.filas),
    };
    return cuenta;
}

function crearDispositivo(nube, datos = vacios(), dueno = null) {
    const d = { datos: clonar(datos), dueno, traidos: 0, avisos: 0 };
    const copia = { leer: () => clonar(d.datos), escribir: nuevos => { d.datos = clonar(nuevos); }, dueno: () => d.dueno, cambiarDueno: id => { d.dueno = id; } };
    d.sinc = crearSincronizador({ nube, copia, alTraer: () => d.traidos++, alFallar: () => d.avisos++ });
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

// ---------- Migración ----------

// Otra cuenta con todo distinto a `completos`
function deLaCuenta() {
    const datos = vacios();
    datos.favoritos = [receta(30), receta(70)];
    datos.plan.martes.almuerzo = ["70"];
    datos.marcadas = ["arroz"];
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
        planes: { cuenta: { recetas: 1, dias: "martes" }, dispositivo: { recetas: 4, dias: "lunes y domingo" } },
        marcado: "cuenta",
        // Los favoritos se suman: no se pierde ninguno
        perdidas: { pesos: 2, perfil: true, compras: 3 },
    });
    const conOtrosFavoritos = { ...completos(), favoritos: [receta(30), receta(70)] };
    assert.equal(decidir(conOtrosFavoritos, completos()).accion, "cargar");
});

await caso("sin planes para elegir solo informa; con el de la cuenta vacío, viene marcado el del dispositivo", () => {
    assert.equal(decidir({ ...completos(), plan: planVacio() }, deLaCuenta()).planes, null);
    assert.equal(decidir({ ...completos(), plan: deLaCuenta().plan }, deLaCuenta()).planes, null);
    const conCuentaSinPlan = decidir(completos(), { ...deLaCuenta(), plan: planVacio() });
    assert.equal(conCuentaSinPlan.marcado, "dispositivo");
    assert.deepEqual(conCuentaSinPlan.planes.cuenta, { recetas: 0, dias: "" });
});

await caso("días y pérdidas en palabras", () => {
    const dias = (...lista) => {
        const datos = completos();
        datos.plan = planVacio();
        lista.forEach(dia => datos.plan[dia].cena.push("1"));
        return decidir(datos, deLaCuenta()).planes.dispositivo.dias;
    };
    assert.equal(dias("lunes", "martes", "miercoles", "jueves"), "lunes a jueves");
    assert.equal(dias("lunes", "martes"), "lunes y martes");
    assert.equal(dias("lunes", "miercoles", "viernes"), "lunes, miércoles y viernes");
    assert.equal(dias("sabado"), "sábado");
    const perdidas = { pesos: 1, perfil: true, compras: 2 };
    assert.equal(describirPerdidas(perdidas, "cuenta"), "1 registro de peso, tu perfil y 2 compras tildadas u ocultas");
    assert.equal(describirPerdidas(perdidas, "dispositivo"), "1 registro de peso y tu perfil");
    assert.equal(describirPerdidas({ pesos: 0, perfil: false, compras: 0 }, "cuenta"), "");
});

await caso("lo guardado en el dispositivo, en palabras", () => {
    // Los favoritos solos siempre se suman: no hay nada que avisar
    const siYaTiene = " Si ya tiene datos, te avisamos antes de borrar algo.";
    assert.equal(describirGuardado(vacios()), "");
    assert.equal(describirGuardado(completos()), `Tenés 3 favoritos, un plan, 2 registros de peso y tu perfil guardados acá. Entrá y los pasamos a tu cuenta.${siYaTiene}`);
    assert.equal(describirGuardado({ ...vacios(), plan: completos().plan }), `Tenés un plan guardado acá. Entrá y lo pasamos a tu cuenta.${siYaTiene}`);
    assert.equal(describirGuardado({ ...vacios(), favoritos: [receta(1)] }), "Tenés 1 favorito guardado acá. Entrá y lo pasamos a tu cuenta.");
    assert.equal(describirGuardado({ ...vacios(), favoritos: [receta(1), receta(2)] }), "Tenés 2 favoritos guardados acá. Entrá y los pasamos a tu cuenta.");
});

await caso("avisa que la cuenta cargó recién cuando llegó, y una vez por conexión", async () => {
    const cuenta = crearCuenta(completos());
    const cargas = [];
    const copia = { leer: () => copia.datos, escribir: datos => { copia.datos = datos; }, dueno: () => copia.de, cambiarDueno: id => { copia.de = id; }, datos: vacios(), de: null };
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
    const esperado = { ...deLaCuenta(), favoritos: sumados() };
    assert.deepEqual([d.datos, cuenta.datos()], [esperado, esperado]);
    assert.deepEqual([d.pregunta, d.dueno, cuenta.guardados], [null, "ana", ["poner favoritos"]]);
});

await caso("seguir con el plan del dispositivo: viaja con sus compras y el resto es de la cuenta", async () => {
    const cuenta = crearCuenta(deLaCuenta());
    const d = crearDispositivo(cuenta, completos());
    await d.migrador.empezar("ana");
    await d.migrador.elegir("dispositivo");
    await d.sinc.terminar();
    const { plan, marcadas, ocultas } = completos();
    const esperado = { ...deLaCuenta(), favoritos: sumados(), plan, marcadas, ocultas };
    assert.deepEqual([d.datos, cuenta.datos()], [esperado, esperado]);
    assert.deepEqual(cuenta.guardados, ["poner favoritos", "reemplazarPlan"]);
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

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
