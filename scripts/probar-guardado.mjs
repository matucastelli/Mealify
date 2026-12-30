// Comprueba que la app siga andando con el almacenamiento dañado, bloqueado o lleno, y que un dato dañado
// nunca vacíe la cuenta. También que un pedido sin respuesta no espere para siempre. Sin red.
// Uso: node scripts/probar-guardado.mjs
import assert from "node:assert/strict";
import { buscarRecetas } from "../src/lib/api.js";
import { alNoPoderGuardar, deSesion, estaDanada, local, olvidarDanados } from "../src/lib/almacen.js";
import { filasDesdeLocal } from "../src/lib/datosCuenta.js";
import { calcularObjetivo } from "../src/lib/macros.js";
import { siguientePorcion } from "../src/lib/porciones.js";
import { crearSincronizador } from "../src/lib/sincronizar.js";
import { agregarFavorito, agregarPropio, anotarBaseCuenta, asignarReceta, borrarDatosLocales, cambiarCuentaLocal, cambiarPropios, clavePropia, escribirDatosLocales, getAgregados, getBaseCuenta, getBusquedasRecientes, getCuentaLocal, getFavoritos, getPasillosPlegados, getPlan, guardarCompras, guardarPesos, leerDatosLocales, olvidarBusquedas, quitarPropio, recordarBusqueda, reponerPropio } from "../src/lib/storage.js";

const guardado = new Map();
let bloqueado = false;
let lugar = Infinity;
const ocupado = () => [...guardado].reduce((suma, [clave, texto]) => suma + clave.length + texto.length, 0);
const almacen = {
    getItem: clave => guardado.get(clave) ?? null,
    setItem: (clave, texto) => {
        const antes = guardado.get(clave);
        guardado.set(clave, String(texto));
        if (ocupado() <= lugar) return;
        if (antes == null) guardado.delete(clave);
        else guardado.set(clave, antes);
        throw new Error("QuotaExceededError");
    },
    removeItem: clave => { guardado.delete(clave); },
};
// Como en el navegador: bloqueado, falla al nombrarlo
for (const nombre of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(globalThis, nombre, { get() { if (bloqueado) throw new Error("SecurityError"); return almacen; } });
}

let avisos = 0;
alNoPoderGuardar(() => avisos++);

let fallas = 0;
async function caso(nombre, prueba) {
    bloqueado = false;
    lugar = Infinity;
    // Sin lugar para guardar o borrar quedaría algo en memoria de la prueba anterior
    borrarDatosLocales();
    guardado.clear();
    olvidarDanados();
    try {
        await prueba();
        console.log(`ok    ${nombre}`);
    } catch (error) {
        fallas++;
        console.log(`FALLA ${nombre}\n      ${error.message.split("\n").join("\n      ")}`);
    }
}

const SEMANA = "2026-12-28";
const receta = { id: 1, title: "Pollo" };
const PERFIL = { sexo: "mujer", edad: 30, altura: 165, peso: 60, actividad: "ligera", meta: "mantener", reparto: null };
const VACIOS = { favoritos: [], planes: {}, compras: {}, agregados: {}, personas: 1, perfil: null, perfilOmitido: false, pesos: [], alergias: [] };

await caso("un texto roto en cualquier clave se lee como vacío y queda aparte", () => {
    const claves = ["favoritos", "planes", "comprasPorSemana", "agregadosPorSemana", "perfil", "pesos", "alergias"];
    claves.forEach(clave => guardado.set(clave, "{roto"));
    assert.deepEqual(leerDatosLocales(), VACIOS);
    claves.forEach(clave => assert.equal(guardado.get(`danado:${clave}`), "{roto"));
    assert.equal(estaDanada(), true);
});

await caso("una forma inesperada no rompe nada", () => {
    for (const texto of ["7", "null", "\"x\"", "[1,null,[]]", "{\"a\":1}", `{"${SEMANA}":7}`, `{"${SEMANA}":{"lunes":3,"marcadas":"x"}}`]) {
        guardado.clear();
        ["favoritos", "planes", "comprasPorSemana", "perfil", "pesos", "alergias", "personas", "pasillosPlegados"].forEach(clave => guardado.set(clave, texto));
        filasDesdeLocal(leerDatosLocales());
    }
});

await caso("de una lista se descarta solo lo que no sirve", () => {
    guardado.set("favoritos", JSON.stringify([null, receta, { title: "sin id" }]));
    guardado.set("pesos", JSON.stringify([{ fecha: "2026-12-01", kg: 60 }, { fecha: "ayer", kg: 1 }, { fecha: "2026-12-02", kg: "x" }]));
    assert.deepEqual(getFavoritos(), [receta]);
    assert.deepEqual(leerDatosLocales().pesos, [{ fecha: "2026-12-01", kg: 60 }]);
});

await caso("un perfil sirve solo si se puede calcular el objetivo", () => {
    guardado.set("perfil", JSON.stringify(PERFIL));
    assert.ok(calcularObjetivo(leerDatosLocales().perfil).calorias > 1000);
    for (const cambio of [{ actividad: "otra" }, { edad: "30" }, { meta: undefined }, { reparto: {} }]) {
        guardado.set("perfil", JSON.stringify({ ...PERFIL, ...cambio }));
        assert.equal(leerDatosLocales().perfil, null);
    }
});

await caso("los pasillos plegados con el nombre de antes siguen plegados", () => {
    guardado.set("pasillosPlegados", JSON.stringify({ "2026-12-28": ["Verdulería", "Frutos secos", "Frutas secas"] }));
    assert.deepEqual(getPasillosPlegados(), { "2026-12-28": ["Verdulería", "Nueces y semillas", "Pasas y frutas desecadas"] });
    guardado.delete("pasillosPlegados");
});

await caso("las últimas tres búsquedas: sin repetir, primero la más nueva, y se van con los datos", () => {
    ["pollo", "  ", "arroz  con leche", "sopa", " POLLO "].forEach(recordarBusqueda);
    assert.deepEqual(getBusquedasRecientes(), ["POLLO", "sopa", "arroz con leche"]);
    recordarBusqueda("tarta");
    assert.deepEqual(getBusquedasRecientes(), ["tarta", "POLLO", "sopa"]);
    olvidarBusquedas();
    assert.deepEqual(getBusquedasRecientes(), []);
    recordarBusqueda("tarta");
    borrarDatosLocales();
    assert.deepEqual(getBusquedasRecientes(), []);
    for (const texto of ["{roto", "7", "[1,null,{}]"]) {
        guardado.set("busquedasRecientes", texto);
        assert.deepEqual(getBusquedasRecientes(), []);
    }
});

await caso("lo agregado a mano a las compras: sin repetir, en orden y por semana", () => {
    const S = "2026-12-28";
    const nombres = () => (getAgregados()[S] ?? []).map(({ nombre, estado }) => `${nombre}:${estado}`);
    assert.equal(agregarPropio(S, "  Papel   higiénico "), true);
    assert.equal(agregarPropio(S, "Pan"), true);
    assert.equal(agregarPropio(S, "pan"), false);
    assert.equal(agregarPropio(S, "   "), false);
    assert.equal(agregarPropio("2027-01-04", "Pan"), true);
    assert.deepEqual(nombres(), ["Papel higiénico:pendiente", "Pan:pendiente"]);
    // Comprado, se puede volver a pedir
    cambiarPropios(S, [clavePropia("Pan")], "marcada");
    assert.equal(agregarPropio(S, "PAN"), true);
    assert.deepEqual(nombres(), ["Papel higiénico:pendiente", "Pan:pendiente"]);
    const [papel] = getAgregados()[S];
    quitarPropio(S, clavePropia(papel.nombre));
    assert.deepEqual(nombres(), ["Pan:pendiente"]);
    reponerPropio(S, papel);
    assert.deepEqual(nombres(), ["Papel higiénico:pendiente", "Pan:pendiente"]);
    agregarPropio(S, "🧻".repeat(80));
    assert.equal(getAgregados()[S].at(-1).nombre, "🧻".repeat(60));
    // Lo que no se entiende se descarta
    guardado.set("agregadosPorSemana", JSON.stringify({ [S]: [{ nombre: 5 }, null, { nombre: "" }, { nombre: "Pan", estado: "otro" }, { nombre: "Pan" }], roto: [{ nombre: "x" }] }));
    assert.deepEqual(getAgregados(), { [S]: [{ nombre: "Pan", estado: "pendiente", orden: 0 }] });
    guardado.delete("agregadosPorSemana");
});

await caso("lo dañado también se borra al cerrar sesión", () => {
    guardado.set("pesos", "{roto");
    leerDatosLocales();
    borrarDatosLocales();
    assert.deepEqual([...guardado.keys()], []);
});

await caso("bloqueado: anda en memoria y avisa una sola vez", async () => {
    bloqueado = true;
    avisos = 0;
    assert.deepEqual(leerDatosLocales(), VACIOS);
    agregarFavorito(receta);
    asignarReceta({ id: "1", porciones: 1 }, SEMANA, "lunes", "cena");
    guardarPesos([{ fecha: "2026-12-01", kg: 60 }]);
    deSesion.escribir("pendiente", "x", { callado: true });
    assert.deepEqual(getFavoritos(), [receta]);
    assert.equal(getPlan(SEMANA).lunes.cena.length, 1);
    assert.equal(deSesion.leer("pendiente"), "x");
    await new Promise(listo => setTimeout(listo));
    assert.equal(avisos, 1);
    borrarDatosLocales();
    assert.deepEqual(leerDatosLocales(), VACIOS);
});

await caso("lleno: las recetas guardadas dejan su lugar", () => {
    local.escribir("cacheRecetasEs3", "x".repeat(500));
    lugar = ocupado() + 10;
    agregarFavorito(receta);
    assert.equal(guardado.has("cacheRecetasEs3"), false);
    assert.deepEqual(JSON.parse(guardado.get("favoritos")), [receta]);
});

await caso("lleno: lo que no entra sigue en memoria, y se guarda cuando hay lugar", () => {
    lugar = 5;
    agregarFavorito(receta);
    assert.deepEqual(getFavoritos(), [receta]);
    assert.equal(guardado.has("favoritos"), false);
    lugar = Infinity;
    agregarFavorito({ id: 2, title: "Arroz" });
    assert.equal(JSON.parse(guardado.get("favoritos")).length, 2);
});

await caso("las porciones de medio en medio se leen, y las que no existen valen 1", () => {
    const porciones = [0.5, 1.5, 2.5, 12, 0, 1.25, 13, "2", null];
    guardado.set("planes", JSON.stringify({ [SEMANA]: { lunes: { cena: porciones.map((porciones, i) => ({ id: i, porciones })) } } }));
    assert.deepEqual(getPlan(SEMANA).lunes.cena.map(item => item.porciones), [0.5, 1.5, 2.5, 12, 1, 1, 1, 1, 1]);
    assert.deepEqual([siguientePorcion(1.5, 1), siguientePorcion(1.5, -1), siguientePorcion(0.5, -1), siguientePorcion(12, 1)], [2, 1, null, null]);
});

// Una cuenta en memoria, con la copia de verdad (la de localStorage)
function conectarCuenta(datos) {
    const cambios = [];
    escribirDatosLocales(datos);
    const filas = filasDesdeLocal(leerDatosLocales());
    cambiarCuentaLocal("ana");
    const copia = { leer: leerDatosLocales, escribir: escribirDatosLocales, dueno: getCuentaLocal, cambiarDueno: id => { olvidarDanados(); cambiarCuentaLocal(id); }, danada: estaDanada, leerBase: getBaseCuenta, anotarBase: anotarBaseCuenta };
    const avisosCuenta = [];
    const sinc = crearSincronizador({ nube: { traer: async () => structuredClone(filas), guardar: async (_, cambio) => { cambios.push(cambio); } }, copia, alTraer: () => {}, alFallar: () => avisosCuenta.push(1) });
    return { sinc, cambios, avisosCuenta, filas };
}
const DATOS = { ...VACIOS, favoritos: [receta], pesos: [{ fecha: "2026-12-01", kg: 60 }], perfil: PERFIL, alergias: ["gluten"] };

await caso("dañado antes de abrir: vuelve lo de la cuenta y no se manda nada", async () => {
    const { sinc, cambios } = conectarCuenta(DATOS);
    guardado.set("favoritos", "{roto");
    guardado.set("pesos", "7");
    sinc.conectar("ana");
    await sinc.terminar();
    sinc.cambiar();
    await sinc.terminar();
    assert.deepEqual(cambios, []);
    assert.deepEqual(leerDatosLocales(), { ...DATOS, planes: {} });
});

await caso("dañado con la app abierta: no se borra nada de la cuenta, y después se puede seguir", async () => {
    const { sinc, cambios, avisosCuenta } = conectarCuenta(DATOS);
    sinc.conectar("ana");
    await sinc.terminar();
    guardado.set("favoritos", "{roto");
    guardarCompras(SEMANA, { marcadas: ["salt"], ocultas: [] });
    sinc.cambiar();
    await sinc.terminar();
    assert.deepEqual(cambios, []);
    assert.equal(avisosCuenta.length, 1);
    assert.deepEqual(getFavoritos(), [receta]);
    guardarCompras(SEMANA, { marcadas: ["salt"], ocultas: [] });
    sinc.cambiar();
    await sinc.terminar();
    assert.deepEqual(cambios.map(({ tabla, accion }) => `${accion} ${tabla}`), ["poner compras"]);
});

await caso("lo que falta mandar a la cuenta se anota, se descarta si está dañado y se borra al cerrar sesión", () => {
    guardado.clear();
    assert.equal(getBaseCuenta(), null);
    const base = { usuarioId: "ana", filas: { plan: [] } };
    anotarBaseCuenta(base);
    assert.deepEqual(getBaseCuenta(), base);
    borrarDatosLocales();
    assert.equal(guardado.has("baseCuenta"), false);
    for (const roto of ["{roto", "3", "[]"]) {
        guardado.set("baseCuenta", roto);
        assert.equal(getBaseCuenta(), null);
        assert.equal(guardado.has("baseCuenta"), false);
    }
    // Se puede volver a armar: no cuenta como un dato perdido
    assert.equal(guardado.has("danado:baseCuenta"), false);
});

await caso("un pedido que no llega es sin conexión, y uno que tarda demasiado, una falla nuestra", async () => {
    let espera;
    const original = globalThis.fetch;
    const conMotivo = async (nombre) => {
        globalThis.fetch = async (_, { signal }) => { espera = signal; throw Object.assign(new Error(nombre), { name: nombre }); };
        return buscarRecetas("pollo").then(() => assert.fail(), error => Boolean(error.sinConexion));
    };
    try {
        assert.equal(await conMotivo("TypeError"), true);
        assert.equal(await conMotivo("TimeoutError"), false);
        assert.ok(espera instanceof AbortSignal);
    } finally {
        globalThis.fetch = original;
    }
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} con fallas`);
process.exit(fallas === 0 ? 0 : 1);
