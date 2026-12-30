// Comprueba las fechas de la semana del plan, la comida que se propone para cada receta y que
// "Vaciar el plan" se pueda deshacer.
// Uso: node scripts/probar-semana.mjs
import assert from "node:assert/strict";
import { claveDeSemana, comidaEnFrase, contarRecetas, describirComida, diaDeHoy, diaSiguiente, fechaConTecla, fechasDeLaSemana, lugaresDe, nombreDeSemana, proponerComida, proximaComida, rangoDeSemana, resumirLugares, semanaAlVolver, semanasDelMes, siguienteLibre, sugerirFranja, sumarSemanas, ultimaSemanaConRecetas } from "../src/lib/semana.js";
import { asignarReceta, crearPlanVacio, getCompras, getComprasPorSemana, getPasillosPlegados, getPlan, getPlanes, guardarCompras, guardarPasillosPlegados, guardarPlan, mostrarCompras, pasarAPlanesPorSemana, pasarCompras, borrarCompras, sacarDeFaltan, toggleCompra } from "../src/lib/storage.js";

const guardado = new Map();
globalThis.localStorage = {
    getItem: clave => guardado.get(clave) ?? null,
    setItem: (clave, valor) => guardado.set(clave, String(valor)),
    removeItem: clave => guardado.delete(clave),
};

let fallas = 0;
function caso(nombre, prueba) {
    guardado.clear();
    try {
        prueba();
        console.log(`ok    ${nombre}`);
    } catch (error) {
        fallas++;
        console.log(`FALLA ${nombre}\n      ${error.message.split("\n").join("\n      ")}`);
    }
}

caso("la semana va de lunes a domingo, también si hoy es domingo a la noche", () => {
    const lunes = new Date(2026, 11, 28, 0, 5);
    const domingo = new Date(2027, 0, 3, 23, 59);
    assert.equal(diaDeHoy(lunes), "lunes");
    assert.equal(diaDeHoy(domingo), "domingo");
    assert.equal(claveDeSemana(lunes), "2026-12-28");
    assert.equal(claveDeSemana(domingo), "2026-12-28");
    assert.equal(claveDeSemana(new Date(2027, 0, 4, 0, 1)), "2027-01-04");
    assert.deepEqual(fechasDeLaSemana("2026-12-28").map(dia => dia.fecha.getDate()), [28, 29, 30, 31, 1, 2, 3]);
});

caso("sumar semanas da siempre lunes, también con cambio de año y de hora", () => {
    assert.equal(sumarSemanas("2026-12-28", 1), "2027-01-04");
    assert.equal(sumarSemanas("2026-03-02", -1), "2026-02-23");
    let semana = "2026-01-05";
    for (let i = 1; i <= 104; i++) {
        semana = sumarSemanas(semana, 1);
        assert.equal(fechasDeLaSemana(semana)[0].fecha.getDay(), 1, semana);
        assert.equal(sumarSemanas("2026-01-05", i), semana);
    }
    assert.equal(semana, "2028-01-03");
});

caso("el calendario con el teclado: días, semanas y meses, también con cambio de mes y de año", () => {
    const con = (tecla, anio, mes, dia) => {
        const nueva = fechaConTecla(new Date(anio, mes - 1, dia), tecla);
        return nueva && [nueva.getFullYear(), nueva.getMonth() + 1, nueva.getDate()].join("-");
    };
    assert.equal(con("ArrowRight", 2026, 12, 31), "2027-1-1");
    assert.equal(con("ArrowLeft", 2026, 3, 1), "2026-2-28");
    assert.equal(con("ArrowDown", 2026, 12, 28), "2027-1-4");
    assert.equal(con("ArrowUp", 2026, 12, 3), "2026-11-26");
    assert.equal(con("Home", 2027, 1, 3), "2026-12-28");
    assert.equal(con("End", 2026, 12, 30), "2027-1-3");
    assert.equal(con("PageDown", 2026, 1, 31), "2026-2-28");
    assert.equal(con("PageUp", 2027, 1, 31), "2026-12-31");
    assert.equal(con("a", 2026, 12, 30), null);
});

caso("dónde está una receta en la semana", () => {
    const plan = crearPlanVacio();
    assert.deepEqual(lugaresDe(5, plan), []);
    assert.equal(resumirLugares([], "2026-12-28", "2026-12-28"), "");
    plan.miercoles.almuerzo.push({ id: "5", porciones: 2 });
    assert.deepEqual(lugaresDe(5, plan), [{ dia: "miercoles", franja: "almuerzo", item: { id: "5", porciones: 2 } }]);
    assert.equal(resumirLugares(lugaresDe(5, plan), "2026-12-28", "2026-12-28"), "mié, almuerzo");
    assert.equal(resumirLugares(lugaresDe(5, plan), "2027-01-04", "2026-12-28"), "mié 6, almuerzo");
    plan.lunes.cena.push({ id: "5", porciones: 1 }, { id: "7", porciones: 1 });
    plan.sabado.colaciones.push({ id: "5", porciones: 1 });
    assert.equal(resumirLugares(lugaresDe("5", plan), "2026-12-28", "2026-12-28"), "lun, cena y 2\u00a0más");
});

caso("la semana en palabras", () => {
    const actual = "2026-12-28";
    const nombres = ["2026-12-14", "2026-12-21", actual, "2027-01-04", "2027-01-11"].map(semana => nombreDeSemana(semana, actual));
    assert.deepEqual(nombres, ["Semana anterior", "Semana pasada", "Esta semana", "Semana que viene", "Más adelante"]);
    assert.equal(rangoDeSemana(actual), "28 dic al 3 ene");
    const comida = { dia: "lunes", franja: "almuerzo" };
    assert.equal(describirComida({ ...comida, semana: actual }, actual), "Lunes · Almuerzo");
    assert.equal(describirComida({ ...comida, semana: "2027-01-04" }, actual), "Lunes 4 de enero · Almuerzo");
    assert.equal(comidaEnFrase({ ...comida, semana: "2027-01-04" }, actual), "lunes 4 de enero, almuerzo");
});

caso("las semanas que se dibujan en un mes", () => {
    assert.deepEqual(semanasDelMes(2026, 11), ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    // Febrero de 2027 va justo de lunes a domingo
    assert.deepEqual(semanasDelMes(2027, 1), ["2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22"]);
});

caso("si la app quedó abierta hasta el lunes, la semana actual pasa a la nueva", () => {
    const cambio = { actualAnterior: "2026-12-28", actualNueva: "2027-01-04" };
    assert.equal(semanaAlVolver({ ...cambio, elegida: "2026-12-28" }), "2027-01-04");
    assert.equal(semanaAlVolver({ ...cambio, elegida: "2026-12-14" }), "2026-12-14");
});

caso("después del domingo viene el lunes", () => {
    assert.equal(diaSiguiente("sabado"), "domingo");
    assert.equal(diaSiguiente("domingo"), "lunes");
});

caso("propone la comida según el tipo de receta, mejor si está libre", () => {
    const libre = crearPlanVacio().lunes;
    const sugerir = (tipos, ocupadas = {}, recordada = "cena") =>
        sugerirFranja(tipos, { ...libre, ...Object.fromEntries(Object.entries(ocupadas).map(([franja, id]) => [franja, [{ id, porciones: 1 }]])) }, { id: "9", recordada });
    assert.equal(sugerir(["breakfast"]), "desayuno");
    assert.equal(sugerir(["main course"]), "almuerzo");
    assert.equal(sugerir(["main course"], { almuerzo: "1" }), "cena");
    assert.equal(sugerir(["main course"], { almuerzo: "1", cena: "2" }), "almuerzo");
    assert.equal(sugerir(["snack"]), "merienda");
    assert.equal(sugerir(["dessert"], { merienda: "1" }), "merienda");
    // Sin saber para qué sirve, la última elegida
    assert.equal(sugerir(["side dish"]), "cena");
    assert.equal(sugerir(undefined), "cena");
    // Nunca donde ya está, salvo que esté en todas
    assert.equal(sugerir(["main course"], { almuerzo: "9", cena: "2" }), "cena");
    assert.equal(sugerir(["main course"], { almuerzo: "9", cena: "9" }), "desayuno");
    assert.equal(sugerir(undefined, { cena: "9" }), "desayuno");
    assert.equal(sugerir(undefined, { desayuno: "9", almuerzo: "9", merienda: "9", cena: "9" }), "cena");
});

const SEMANA = "2026-12-28";
const receta = (id, porciones = 1) => ({ id, porciones });

caso("vaciar una semana y deshacerlo la deja como estaba, sin tocar las otras", () => {
    asignarReceta(receta("1"), "2026-12-21", "martes", "almuerzo");
    guardarCompras("2026-12-21", { marcadas: ["eggs"], ocultas: [] });
    asignarReceta(receta("716429"), SEMANA, "lunes", "cena");
    guardarCompras(SEMANA, { marcadas: ["garlic"], ocultas: ["rice"] });
    const anterior = { plan: getPlan(SEMANA), compras: getCompras(SEMANA) };

    guardarPlan(SEMANA, crearPlanVacio());
    borrarCompras(SEMANA);
    assert.deepEqual(getPlan(SEMANA), crearPlanVacio());
    assert.deepEqual(getCompras(SEMANA), { marcadas: [], ocultas: [] });
    assert.deepEqual(Object.keys(getPlanes()), ["2026-12-21"]);
    assert.deepEqual(getCompras("2026-12-21").marcadas, ["eggs"]);

    guardarPlan(SEMANA, anterior.plan);
    guardarCompras(SEMANA, anterior.compras);
    assert.deepEqual(getPlan(SEMANA), anterior.plan);
    assert.deepEqual(getCompras(SEMANA), { marcadas: ["garlic"], ocultas: ["rice"] });
});

caso("limpiar y restaurar pasan de un grupo al otro sin tocar lo demás", () => {
    const OTRA = "2027-02-01";
    guardarCompras(OTRA, { marcadas: ["garlic", "eggs"], ocultas: ["rice"] });
    pasarCompras(OTRA, ["garlic", "eggs"], "ocultas");
    assert.deepEqual(getCompras(OTRA), { marcadas: [], ocultas: ["rice", "garlic", "eggs"] });
    pasarCompras(OTRA, ["garlic", "eggs"], "marcadas");
    assert.deepEqual(getCompras(OTRA), { marcadas: ["garlic", "eggs"], ocultas: ["rice"] });
    borrarCompras(OTRA);
});

caso("lo que falta de la despensa: se anota, se compra, se destilda y se saca", () => {
    const OTRA = "2027-02-01";
    mostrarCompras(OTRA, ["salt"], ["salt"]);
    assert.deepEqual(getCompras(OTRA), { marcadas: [], ocultas: [], faltan: ["salt"] });
    // Comprada ya no falta, y limpiarla no toca las otras
    mostrarCompras(OTRA, ["oil"], ["oil"]);
    toggleCompra(OTRA, "salt");
    assert.deepEqual(getCompras(OTRA), { marcadas: ["salt"], ocultas: [], faltan: ["oil"] });
    pasarCompras(OTRA, ["salt"], "ocultas");
    assert.deepEqual(getCompras(OTRA), { marcadas: [], ocultas: ["salt"], faltan: ["oil"] });
    mostrarCompras(OTRA, ["salt"], ["salt"]);
    assert.deepEqual(getCompras(OTRA).faltan, ["oil", "salt"]);
    // Sumar una receta no cambia lo que falta
    mostrarCompras(OTRA, ["salt", "eggs"]);
    assert.deepEqual(getCompras(OTRA).faltan, ["oil", "salt"]);
    sacarDeFaltan(OTRA, "oil");
    sacarDeFaltan(OTRA, "salt");
    // Sin nada no se guarda la semana
    assert.equal(getComprasPorSemana()[OTRA], undefined);
});

caso("pasillos plegados: por semana, sin las que pasaron ni datos rotos", () => {
    guardarPasillosPlegados({ "2026-12-21": ["Carnicería"], [SEMANA]: ["Verdulería"], "2027-01-04": [] }, SEMANA);
    assert.deepEqual(getPasillosPlegados(), { [SEMANA]: ["Verdulería"] });
    for (const roto of ["{", "null", "[]", "{\"a\":3}"]) {
        localStorage.setItem("pasillosPlegados", roto);
        assert.deepEqual(getPasillosPlegados(), {});
    }
    localStorage.removeItem("pasillosPlegados");
});

caso("lo tildado en una semana no aparece en otra", () => {
    toggleCompra(SEMANA, "garlic");
    assert.deepEqual(getCompras("2027-01-04").marcadas, []);
    toggleCompra(SEMANA, "garlic");
    assert.equal(guardado.get("comprasPorSemana"), "{}");
});

caso("la última semana con recetas, aunque haya semanas vacías en el medio", () => {
    asignarReceta(receta("1"), "2026-11-30", "lunes", "cena");
    asignarReceta(receta("2"), "2026-12-07", "lunes", "cena");
    asignarReceta(receta("3"), "2027-01-11", "lunes", "cena");
    assert.equal(ultimaSemanaConRecetas(getPlanes(), SEMANA), "2026-12-07");
    assert.equal(ultimaSemanaConRecetas(getPlanes(), "2026-11-30"), null);
    assert.equal(contarRecetas(getPlanes()["2026-12-07"]), 1);
    assert.equal(contarRecetas(undefined), 0);
});

caso("la próxima comida libre de la semana, sin merienda ni colaciones", () => {
    const plan = structuredClone(getPlan("2030-01-07"));
    const desde = (dia, franja) => {
        const libre = siguienteLibre(plan, { semana: SEMANA, dia, franja });
        return libre && [libre.semana, libre.dia, libre.franja];
    };
    assert.deepEqual(desde("martes", "almuerzo"), [SEMANA, "martes", "cena"]);
    assert.deepEqual(desde("martes", "merienda"), [SEMANA, "martes", "cena"]);
    assert.deepEqual(desde("martes", "colaciones"), [SEMANA, "miercoles", "desayuno"]);
    plan.martes.cena = [receta("1")];
    plan.miercoles.desayuno = [receta("2")];
    assert.deepEqual(desde("martes", "almuerzo"), [SEMANA, "miercoles", "almuerzo"]);
    // No vuelve a los días que ya pasaron ni sigue en otra semana
    assert.equal(desde("domingo", "cena"), null);
});

caso("la próxima comida sale de la hora, y saltea lo que ya está", () => {
    const a = (dia, hora) => new Date(2026, 11, dia, hora, 30);
    const comida = (planes, ahora) => {
        const proxima = proximaComida(planes, ahora);
        return proxima && [proxima.semana, proxima.dia, proxima.franja];
    };
    assert.deepEqual(comida({}, a(30, 7)), ["2026-12-28", "miercoles", "desayuno"]);
    assert.deepEqual(comida({}, a(30, 10)), ["2026-12-28", "miercoles", "almuerzo"]);
    assert.deepEqual(comida({}, a(30, 16)), ["2026-12-28", "miercoles", "cena"]);
    // Tarde a la noche, mañana; el domingo, la semana que viene
    assert.deepEqual(comida({}, a(30, 23)), ["2026-12-28", "jueves", "desayuno"]);
    assert.deepEqual(comida({}, a(27, 22)), ["2026-12-28", "lunes", "desayuno"]);
    const plan = crearPlanVacio();
    plan.miercoles.almuerzo = [{ id: "1", porciones: 1 }];
    assert.deepEqual(comida({ "2026-12-28": plan }, a(30, 12)), ["2026-12-28", "miercoles", "cena"]);
    plan.domingo.cena = [{ id: "1", porciones: 1 }];
    assert.equal(comida({ "2026-12-28": plan }, new Date(2027, 0, 3, 20)), null);
});

// ---------- Lo guardado antes de tener semanas ----------

const viejo = () => {
    const dias = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
    const plan = Object.fromEntries(dias.map(dia => [dia, { desayuno: [], almuerzo: [], cena: [] }]));
    plan.lunes.almuerzo = ["1", "2"];
    guardado.set("plan", JSON.stringify(plan));
    guardado.set("comprasMarcadas", JSON.stringify(["garlic", "extra virgin olive oil|g"]));
    guardado.set("comprasOcultas", JSON.stringify(["rice"]));
};

caso("el plan de antes y sus compras pasan a la semana de hoy, con 1 porción", () => {
    viejo();
    pasarAPlanesPorSemana(new Date(2027, 0, 3, 22));
    assert.deepEqual(getPlan(SEMANA).lunes.almuerzo, [receta("1"), receta("2")]);
    assert.deepEqual(getPlan(SEMANA).lunes.merienda, []);
    assert.deepEqual(getCompras(SEMANA), { marcadas: ["garlic", "olive oil"], ocultas: ["rice"] });
    assert.deepEqual([...guardado.keys()].sort(), ["comprasPorSemana", "planes"]);
    const antes = [...guardado];
    pasarAPlanesPorSemana(new Date(2027, 0, 20));
    assert.deepEqual([...guardado], antes);
});

caso("una pestaña con la versión anterior no pisa lo nuevo", () => {
    asignarReceta(receta("9"), SEMANA, "lunes", "cena");
    guardarCompras(SEMANA, { marcadas: ["eggs"], ocultas: [] });
    viejo();
    assert.deepEqual(getPlan(SEMANA).lunes.cena, [receta("9")]);
    assert.deepEqual(getPlan(SEMANA).lunes.almuerzo, []);
    assert.deepEqual(getCompras(SEMANA).marcadas, ["eggs"]);
});

caso("lo que no se entiende no rompe el plan", () => {
    guardado.set("planes", JSON.stringify({ [SEMANA]: { lunes: { cena: [{ id: "1", porciones: "abc" }, { id: 2, porciones: 0.5 }, null, {}], sobremesa: [{ id: "3" }] } } }));
    assert.deepEqual(getPlan(SEMANA).lunes.cena, [receta("1"), receta("2", 0.5)]);
    assert.deepEqual(Object.keys(getPlan(SEMANA).lunes), ["desayuno", "almuerzo", "merienda", "cena", "colaciones"]);
});

caso("\"Agregar al plan\" propone un lugar libre para esa receta, y no uno ocupado", () => {
    const con = (...ocupadas) => {
        const plan = crearPlanVacio();
        ocupadas.forEach(([dia, franja]) => plan[dia][franja].push(receta("1")));
        return plan;
    };
    const proponer = (tipos, plan, dia = "martes", recordada = "almuerzo") => {
        const comida = proponerComida(tipos, plan, { semana: SEMANA, dia, id: "9", recordada });
        assert.equal(comida.semana, SEMANA);
        return [comida.dia, comida.franja];
    };
    const plato = ["lunch", "main course", "dinner"];
    assert.deepEqual(proponer(plato, con()), ["martes", "almuerzo"]);
    assert.deepEqual(proponer(plato, con(["martes", "almuerzo"])), ["martes", "cena"]);
    assert.deepEqual(proponer(plato, con(["martes", "almuerzo"], ["martes", "merienda"], ["martes", "cena"])), ["miercoles", "almuerzo"]);
    assert.deepEqual(proponer(["dessert"], con(["martes", "merienda"])), ["miercoles", "merienda"]);
    // Sin saber para qué comida es
    assert.deepEqual(proponer([], con()), ["martes", "almuerzo"]);
    assert.deepEqual(proponer(undefined, con(["martes", "almuerzo"])), ["martes", "cena"]);
    // No queda nada libre desde ese día
    assert.deepEqual(proponer(plato, con(["domingo", "almuerzo"], ["domingo", "cena"]), "domingo"), ["domingo", "almuerzo"]);
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exitCode = fallas === 0 ? 0 : 1;
