// Compara src/lib/listaCompras.js con cuentas hechas a mano y prueba los nombres de
// src/lib/ingredientes.js, también con las recetas de mocks/. Uso: node scripts/probar-compras.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { actualizarClaves, claveIngrediente, nombreIngrediente, seCompra } from "../src/lib/ingredientes.js";
import { esPorcionChica, PASOS_PORCIONES, porcionesACocinar, siguienteParaCocinar, siguientePorcion, textoPorciones } from "../src/lib/porciones.js";
import { armarListaCompras, compararPasillos, contarCompras, porcionesEnElPlan, revisarComprados, separarDespensa, sumarPropios, textoParaCompartir } from "../src/lib/listaCompras.js";

let fallas = 0;
function caso(nombre, prueba) {
    try {
        prueba();
        console.log(`ok    ${nombre}`);
    } catch (error) {
        fallas++;
        console.log(`FALLA ${nombre}\n      ${error.message.split("\n").join("\n      ")}`);
    }
}

const ingrediente = (name, amount, unit) => ({ name, amount, unit, aisle: "Produce" });
const guiso = { id: 1, title: "Guiso", servings: 4, extendedIngredients: [ingrediente("chicken", 800, "g"), ingrediente("eggs", 4, "")] };
const ensalada = { id: 2, title: "Ensalada", servings: 2, extendedIngredients: [ingrediente("chicken", 100, "g")] };

const item = (id) => ({ id, porciones: 1 });
const plan = {
    lunes: { desayuno: [], almuerzo: [item("1")], cena: [item("2")] },
    martes: { desayuno: [], almuerzo: [item("1")], cena: [] },
};
const fila = (lista, clave) => lista.find(i => i.clave === clave);

caso("veces de cada receta en la semana", () => {
    assert.deepEqual([...porcionesEnElPlan(plan)], [["1", [1, 1]], ["2", [1]]]);
});

caso("la misma receta con distintas porciones se suma", () => {
    const enElPlan = porcionesEnElPlan({
        lunes: { almuerzo: [{ id: "1", porciones: 0.5 }], cena: [] },
        jueves: { almuerzo: [], cena: [{ id: "1", porciones: 2 }] },
    });
    assert.deepEqual([...enElPlan], [["1", [0.5, 2]]]);
    // 800 g ÷ 4 porciones × 2,5. El "×2" son las veces, no las porciones
    const pollo = fila(armarListaCompras([guiso], [], { enElPlan }), "chicken");
    assert.equal(pollo.totales.g, 500);
    assert.deepEqual(pollo.recetas, ["Guiso ×2"]);
    // Para 2: ½ + 1 y 2 + 1 son 4,5 porciones
    assert.equal(fila(armarListaCompras([guiso], [], { enElPlan, personas: 2 }), "chicken").totales.g, 900);
});

caso("lo que se come de más es solo propio: los demás comen una porción", () => {
    // Sopa de 150 kcal y pollo de 480; sin calorías no se puede saber si es chica
    assert.deepEqual([[1, 2, 150], [2, 2, 150], [3, 2, 480], [0.5, 2, 480], [2, 4, 480], [6, 2, null], [6, 2, undefined]].map(caso => porcionesACocinar(...caso)), [2, 3, 4, 1.5, 5, 7, 7]);
    assert.deepEqual([0.5, 1, 6, 12].map(porciones => porcionesACocinar(porciones, 1, 135)), [0.5, 1, 6, 12]);
});

caso("si la porción es chica, los demás comen lo mismo", () => {
    assert.deepEqual([[2, 135], [3, 135], [3, 199], [3, 200], [3, null], [6, 0]].map(caso => esPorcionChica(...caso)), [false, true, true, false, false, true]);
    assert.deepEqual([porcionesACocinar(6, 2, 135), porcionesACocinar(6, 3, 135)], [12, 18]);
});

caso("6 porciones para 2 personas de una receta que rinde 4", () => {
    const enElPlan = porcionesEnElPlan({ lunes: { almuerzo: [{ id: "1", porciones: 6 }] } });
    const lista = armarListaCompras([guiso], [], { enElPlan, personas: 2 });
    // 6 + 1 = 7 porciones de 200 g y 1 huevo
    assert.equal(fila(lista, "chicken").totales.g, 1400);
    assert.equal(fila(lista, "eggs").totales.u, 7);
    assert.deepEqual(fila(lista, "chicken").recetas, ["Guiso"]);
    // Si cada una tiene 135 kcal: 6 + 6 = 12, tres veces la receta
    const chica = armarListaCompras([{ ...guiso, macros: { calorias: 135 } }], [], { enElPlan, personas: 2 });
    assert.equal(fila(chica, "chicken").totales.g, 2400);
});

caso("subir las porciones devuelve a pendientes lo comprado, y bajarlas lo tilda", () => {
    const lista = porciones => armarListaCompras([guiso], [], { enElPlan: new Map([["1", [porciones]]]) });
    const { comprado } = revisarComprados({ ingredientes: lista(1), marcadas: ["chicken"], ocultas: [], comprado: new Map() });
    assert.deepEqual(revisarComprados({ ingredientes: lista(6), marcadas: ["chicken"], ocultas: [], comprado }).faltan, ["chicken"]);
    const bajar = revisarComprados({ ingredientes: lista(0.5), marcadas: [], ocultas: [], comprado });
    assert.deepEqual([bajar.faltan, bajar.alcanzan], [[], ["chicken"]]);
});

caso("pasos de las porciones: media y de 1 a 12", () => {
    assert.deepEqual(PASOS_PORCIONES, [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.equal(siguientePorcion(1, -1), 0.5);
    assert.equal(siguientePorcion(0.5, 1), 1);
    assert.deepEqual([siguientePorcion(1, 1), siguientePorcion(2, 1), siguientePorcion(2.5, 1), siguientePorcion(4, -1), siguientePorcion(3, -1)], [1.5, 2.5, 3, 3, 2.5]);
    assert.equal(siguientePorcion(5, 1), 6);
    assert.equal(siguientePorcion(12, 1), null);
    assert.equal(siguientePorcion(0.5, -1), null);
});

caso("texto de las porciones", () => {
    assert.deepEqual([0.5, 1, 2, 12, 2.5].map(textoPorciones), ["½ porción", "1 porción", "2 porciones", "12 porciones", "2½ porciones"]);
});

caso("una porción para una persona", () => {
    // 800 g ÷ 4 porciones = 200 g
    assert.equal(fila(armarListaCompras([guiso], []), "chicken").totales.g, 200);
});

caso("receta repetida, sumada con otra", () => {
    // 2 × 200 g de guiso + 100 ÷ 2 = 50 g de ensalada
    const pollo = fila(armarListaCompras([guiso, ensalada], [], { enElPlan: porcionesEnElPlan(plan) }), "chicken");
    assert.equal(pollo.totales.g, 450);
    assert.deepEqual(pollo.recetas, ["Guiso ×2", "Ensalada"]);
    assert.equal(pollo.comprar, "500 g");
});

caso("de 1 a 2 personas se duplica", () => {
    const pollo = fila(armarListaCompras([guiso, ensalada], [], { enElPlan: porcionesEnElPlan(plan), personas: 2 }), "chicken");
    assert.equal(pollo.totales.g, 900);
    assert.equal(pollo.comprar, "1 kg");
});

caso("sin porciones (o en 0) se toma la receta entera", () => {
    assert.equal(fila(armarListaCompras([{ ...guiso, servings: 0 }], []), "chicken").totales.g, 800);
    assert.equal(fila(armarListaCompras([{ ...guiso, servings: undefined }], []), "chicken").totales.g, 800);
});

caso("los restos de dividir no suman una unidad de más", () => {
    // 2/5 + 7/5 + 1/5 da 2,0000000000000004: sin redondear, se comprarían 3
    const tomate = (id, amount, servings) => ({ id, title: `T${id}`, servings, extendedIngredients: [ingrediente("tomato", amount, "")] });
    const lista = armarListaCompras([tomate(1, 2, 5), tomate(2, 7, 5), tomate(3, 1, 5)], []);
    assert.equal(fila(lista, "tomato").totales.u, 2);
    assert.equal(fila(lista, "tomato").comprar, "2 unidades");
});

caso("los ocultos y las claves no cambian", () => {
    assert.deepEqual(armarListaCompras([guiso], ["chicken"], { personas: 3 }).map(i => i.clave), ["eggs"]);
});

// ---------- Seguro ya tenés ----------

const conPasillo = (name, amount, unit, aisle = "Spices and Seasonings") => ({ name, amount, unit, aisle });
const NADA = { marcadas: [], ocultas: [], faltan: [] };
const adobo = (extendedIngredients) => armarListaCompras([{ id: 9, title: "Adobo", servings: 1, extendedIngredients }], []);
const deDespensa = (lista, estados = NADA) => separarDespensa(lista, estados).despensa.map(i => i.clave);

caso("aceite, vinagre, sal y especias comunes van aparte; primero, los de siempre", () => {
    const lista = adobo([
        conPasillo("chicken", 500, "g", "Meat"), conPasillo("cinnamon", 5, "ml"), conPasillo("salt", 1, "serving"), conPasillo("oregano", 5, "ml"),
        conPasillo("vegetable oil", 30, "ml", "Oil, Vinegar, Salad Dressing"), conPasillo("tsp paprika", 1, "", "Produce"), conPasillo("cider vinegar", 15, "ml", "Oil, Vinegar, Salad Dressing"),
    ]);
    assert.deepEqual(deDespensa(lista), ["oil", "salt", "apple cider vinegar", "cinnamon", "oregano", "paprika"]);
    assert.deepEqual(separarDespensa(lista, NADA).paraComprar.map(i => i.clave), ["chicken"]);
});

caso("cuántas cosas tiene la lista y cuántas faltan, sin lo que se suele tener en casa", () => {
    const lista = adobo([conPasillo("chicken", 500, "g", "Meat"), conPasillo("rice", 200, "g", "Pasta and Rice"), conPasillo("onion", 2, "", "Produce"), conPasillo("salt", 1, "serving")]);
    const clave = (nombre) => lista.find(i => i.clave === nombre).clave;
    assert.deepEqual(contarCompras(lista, NADA), { total: 3, faltan: 3 });
    // Lo tildado y lo que se limpió ya está comprado; de la sal, recién cuenta cuando se dice que falta
    assert.deepEqual(contarCompras(lista, { marcadas: [clave("chicken")], ocultas: [clave("onion")], faltan: [] }), { total: 3, faltan: 1 });
    assert.deepEqual(contarCompras(lista, { ...NADA, faltan: [clave("salt")] }), { total: 4, faltan: 4 });
    assert.deepEqual(contarCompras([], NADA), { total: 0, faltan: 0 });
});

caso("lo que no es común, lo fresco y lo que se usa mucho quedan en la lista", () => {
    assert.deepEqual(deDespensa(adobo([
        conPasillo("sesame oil", 15, "ml", "Oil, Vinegar, Salad Dressing"), conPasillo("ranch dressing", 15, "ml", "Oil, Vinegar, Salad Dressing"),
        conPasillo("cardamom", 5, "ml"), conPasillo("star anise", 2, ""), conPasillo("oregano", 5, "ml", "Produce"),
    ])), []);
    assert.deepEqual([250, 251].map(ml => deDespensa(adobo([conPasillo("oil", ml, "ml", "Oil")])).length), [1, 0]);
    assert.deepEqual([60, 61].map(ml => deDespensa(adobo([conPasillo("cumin", ml, "ml")])).length), [1, 0]);
});

caso("lo que falta, se compró o se limpió va con lo demás", () => {
    const lista = adobo([conPasillo("salt", 5, "ml"), conPasillo("pepper", 5, "ml"), conPasillo("cumin", 5, "ml"), conPasillo("nutmeg", 5, "ml")]);
    assert.deepEqual(deDespensa(lista, { marcadas: ["salt"], ocultas: ["cumin"], faltan: ["pepper"] }), ["nutmeg"]);
});

// ---------- Nombres ----------

caso("limpia los nombres reales y junta sinónimos; repetirlo da lo mismo", () => {
    const CLAVES = {
        "oil": "oil", "vegetable oil": "oil",
        "extra virgin olive oil": "olive oil",
        "firmly brown sugar": "brown sugar",
        "flour to dust": "flour",
        "all purpose flour dissolve in 1 of water": "flour",
        "tsp paprika": "paprika", "tsp chili powder": "chili powder",
        "couple of pepper flakes": "pepper flakes",
        "sea salt": "salt", "catsup": "ketchup",
        "water chestnuts": "water chestnuts",
        "boned and skinned chicken breast halves": "chicken breast", "Chicken Breasts": "chicken breast",
        "long grained rice": "rice", "freshly ground black pepper": "pepper",
        // No se confunden con otra cosa
        "peppers": "bell pepper", "minced beef": "ground beef", "ground pork": "ground pork",
        "shredded coconut": "shredded coconut", "garlic cloves": "garlic", "cloves": "cloves",
        "gluten free flour": "gluten free flour", "rice vinegar": "rice vinegar",
        "pollo, sin piel": "pollo, sin piel", "sal \"fina\"": "sal \"fina\"",
    };
    for (const [original, clave] of Object.entries(CLAVES)) {
        assert.equal(claveIngrediente(original), clave);
        assert.equal(claveIngrediente(clave), clave);
    }
});

caso("un nombre que solo es una forma sale del texto original", () => {
    assert.equal(claveIngrediente("strips", "Strips, Green Pepper"), "green pepper");
    assert.equal(claveIngrediente("strips"), "strips");
    assert.equal(claveIngrediente("strips", "Strips"), "strips");
});

caso("nombres en español, y el agua no se compra", () => {
    assert.equal(nombreIngrediente("oil", "petróleo"), "Aceite");
    assert.equal(nombreIngrediente("calamansi", "calamansi"), "calamansi");
    assert.equal(nombreIngrediente("calamansi"), "calamansi");
    assert.equal(seCompra("water"), false);
    assert.equal(seCompra("water chestnuts"), true);
});

caso("lo tildado con nombres de antes sigue tildado, sin repetidos", () => {
    assert.deepEqual(actualizarClaves(["extra virgin olive oil", "olive oil", "calamansi"]), ["olive oil", "calamansi"]);
});

caso("aceite de oliva y extra virgen son una sola fila, sin agua", () => {
    const receta = (id, name) => ({ id, title: `R${id}`, servings: 1, extendedIngredients: [ingrediente(name, 2, "tbsp"), ingrediente("water", 1, "cup")] });
    const lista = armarListaCompras([receta(1, "olive oil"), receta(2, "extra virgin olive oil")], []);
    assert.deepEqual(lista.map(i => [i.nombre, i.totales.ml, i.recetas.length]), [["Aceite de oliva", 60, 2]]);
    assert.deepEqual(armarListaCompras([receta(1, "extra virgin olive oil")], ["olive oil"]), []);
});

caso("todos los ingredientes de mocks/ tienen nombre propio y una clave estable", () => {
    const SIN_NOMBRE = ["calamansi", "sauce of the chicken from the turbo broiler"];
    const carpeta = new URL("../mocks/", import.meta.url);
    const recetas = readdirSync(carpeta).filter(archivo => archivo.startsWith("detalle_n_"))
        .map(archivo => JSON.parse(readFileSync(new URL(archivo, carpeta), "utf8")));
    for (const { name, originalName } of recetas.flatMap(receta => receta.extendedIngredients ?? [])) {
        const clave = claveIngrediente(name, originalName);
        assert.equal(claveIngrediente(clave), clave);
        if (!SIN_NOMBRE.includes(clave)) assert.notEqual(nombreIngrediente(clave, "SIN NOMBRE"), "SIN NOMBRE", name);
    }
});

caso("cantidades que se pueden comprar", () => {
    const con = (...ingredientes) => Object.fromEntries(
        armarListaCompras([{ id: 1, title: "X", servings: 1, extendedIngredients: ingredientes.map(([name, amount, unit, aisle, originalName]) => ({ name, amount, unit, aisle, originalName })) }], [])
            .map(({ nombre, pasillo, comprar, necesitas }) => [nombre, [comprar, necesitas, pasillo]]));

    // La unidad viene en el nombre, y el pasillo, equivocado
    assert.deepEqual(con(["tsp paprika", 1, "", "Produce"]), { Pimentón: ["1 paquete", "~5 ml", "Especias y condimentos"] });
    // Las hierbas frescas siguen en la verdulería
    assert.equal(con(["parsley", 1, "", "Produce"]).Perejil[2], "Verdulería");

    // Verduras: unidades y cucharadas juntas; una cucharadita no suma otra
    assert.deepEqual(con(["scallions", 3, "", "Produce"], ["scallions", 1, "tsp", "Produce"])["Cebolla de verdeo"], ["3 unidades", "", "Verdulería"]);
    assert.deepEqual(con(["onion", 0.78, "", "Produce"]).Cebolla, ["1 unidad", "", "Verdulería"]);
    assert.deepEqual(con(["onion", 2, "tbsp", "Produce"]).Cebolla, ["1 unidad", "½ unidad", "Verdulería"]);
    assert.deepEqual(con(["onion", 160, "g", "Produce"]).Cebolla, ["250 g", "~160 g", "Verdulería"]);
    assert.deepEqual(con(["onion", 220, "g", "Produce"], ["onion", 1, "", "Produce"]).Cebolla, ["3 unidades", "", "Verdulería"]);

    // Para arriba: a la mitad, y desde 5, al entero
    assert.equal(con(["garlic", 6.2, "cloves", "Produce"]).Ajo[1], "7 dientes");
    assert.equal(con(["garlic", 2.2, "cloves", "Produce"]).Ajo[1], "2½ dientes");
    assert.equal(con(["garlic", 1, "clove", "Produce"]).Ajo[1], "1 diente");

    // Un pollo entero no se mezcla con los gramos
    assert.deepEqual(con(["chicken", 500, "g", "Meat", "chicken, deboned"], ["chicken", 1, "", "Meat", "whole Chicken"]), {
        Pollo: ["500 g", "~500 g", "Carnicería"], "Pollo entero": ["1 unidad", "", "Carnicería"],
    });

    // Lo seco se compra por peso; lo líquido, no
    assert.deepEqual(con(["cornstarch", 1, "tbsp", "Baking"]).Maicena.slice(0, 2), ["500 g", "~15 g"]);
    assert.equal(con(["vanilla extract", 1, "tsp", "Baking"])["Esencia de vainilla"]?.[1] ?? "~5 ml", "~5 ml");
    assert.equal(con(["lemon juice", 2, "tbsp", "Produce"])["Jugo de limón"][0], "250 ml");
});

caso("lo comprado que no alcanza vuelve a pendientes, y si vuelve a alcanzar se tilda solo", () => {
    // Por persona: 200 g de pollo (250 g, 500 g, 1 kg...) y 1 huevo (de a 6)
    const para = n => armarListaCompras([guiso], [], { personas: n });
    const pollo = "chicken";
    const huevo = para(1).find(({ clave }) => clave !== pollo).clave;
    // Como en la app: se revisa, y lo que falta o alcanza cambia lo tildado
    const estado = { marcadas: [pollo], ocultas: [huevo], comprado: new Map() };
    const revisar = (ingredientes) => {
        const { comprado, faltan, alcanzan } = revisarComprados({ ingredientes, ...estado });
        const con = (cual) => alcanzan.filter(clave => comprado.get(clave).estado === cual);
        estado.marcadas = [...estado.marcadas.filter(clave => !faltan.includes(clave)), ...con("marcada")];
        estado.ocultas = [...estado.ocultas.filter(clave => !faltan.includes(clave)), ...con("oculta")];
        estado.comprado = comprado;
        return { faltan, alcanzan };
    };
    const igual = { faltan: [], alcanzan: [] };

    assert.deepEqual(revisar(para(1)), igual);
    // De 1 a 2: hace falta más pollo y la media docena alcanza
    assert.deepEqual(revisar(para(2)), { faltan: [pollo], alcanzan: [] });
    // De 2 a 7: ahora también huevos. El pollo ya estaba pendiente
    assert.deepEqual(revisar(para(7)), { faltan: [huevo], alcanzan: [] });
    assert.deepEqual(revisar(para(7)), igual);
    // De vuelta a 1: alcanza todo, y cada cosa queda como estaba: tildada o limpiada
    assert.deepEqual(revisar(para(1)), { faltan: [], alcanzan: [huevo, pollo] });
    assert.deepEqual([estado.marcadas, estado.ocultas], [[pollo], [huevo]]);
    // Sin cambios no se anota nada nuevo: si no, la pantalla se dibujaría sin parar
    const antes = estado.comprado;
    revisar(para(1));
    assert.equal(estado.comprado, antes);

    // Otra receta con el mismo ingrediente: 200 g + 50 g entran en el paquete de 250 g, y otra vez no
    const conEnsalada = (veces) => armarListaCompras([guiso, ensalada], [], { enElPlan: new Map([["1", [1]], ["2", Array(veces).fill(1)]]) });
    assert.deepEqual(revisar(conEnsalada(1)), igual);
    assert.deepEqual(revisar(conEnsalada(2)), { faltan: [pollo], alcanzan: [] });
    // Al sacar la receta alcanza de nuevo
    assert.deepEqual(revisar(para(1)), { faltan: [], alcanzan: [pollo] });
});

caso("lo comprado para más sigue alcanzando al bajar y volver a subir", () => {
    const lista = n => armarListaCompras([guiso], [], { personas: n });
    const { comprado } = revisarComprados({ ingredientes: lista(7), marcadas: ["chicken"], ocultas: [], comprado: new Map() });
    for (const n of [2, 7]) assert.deepEqual(revisarComprados({ ingredientes: lista(n), marcadas: ["chicken"], ocultas: [], comprado }).faltan, []);
    // Lo tildado de una receta que ya no está en el plan no cuenta
    assert.deepEqual(revisarComprados({ ingredientes: lista(5), marcadas: ["leche"], ocultas: [], comprado: new Map() }).faltan, []);
});

caso("porciones para cocinar de la receta abierta: de a una, de 1 a 144", () => {
    assert.deepEqual([siguienteParaCocinar(4, 1), siguienteParaCocinar(4, -1)], [5, 3]);
    assert.deepEqual([siguienteParaCocinar(0.5, 1), siguienteParaCocinar(0.5, -1)], [1, null]);
    assert.deepEqual([siguienteParaCocinar(4.5, 1), siguienteParaCocinar(4.5, -1)], [5, 4]);
    assert.deepEqual([siguienteParaCocinar(1, -1), siguienteParaCocinar(144, 1), siguienteParaCocinar(143, 1)], [null, null, 144]);
});

caso("los pasillos van en el orden en que se recorren", () => {
    const pasillos = ["Otros", "Congelados", "Bebidas", "Pasillo nuevo", "Especias y condimentos", "Panadería", "Aderezos y salsas", "Lácteos y huevos", "Carnicería", "Verdulería"];
    assert.deepEqual(pasillos.sort(compararPasillos), ["Verdulería", "Carnicería", "Lácteos y huevos", "Panadería", "Aderezos y salsas", "Especias y condimentos", "Bebidas", "Congelados", "Pasillo nuevo", "Otros"]);
});

caso("los aros de cebolla son cebolla, también lo ya tildado", () => {
    const lista = armarListaCompras([{ id: 9, title: "Pollo", servings: 1, extendedIngredients: [ingrediente("onion rings", 1, "cup"), ingrediente("onion", 1, "")] }], []);
    assert.deepEqual(lista.map(({ nombre, comprar }) => [nombre, comprar]), [["Cebolla", "3 unidades"]]);
    assert.deepEqual(actualizarClaves(["onion rings", "onion"]), ["onion"]);
});

caso("cuando se usa muy poco de un paquete, se dice", () => {
    const usaPoco = (name, amount, unit, aisle = "Condiments") => armarListaCompras([{ id: 9, title: "Pollo", servings: 1, extendedIngredients: [{ ...ingrediente(name, amount, unit), aisle }] }], [])[0].usaPoco;
    assert.equal(usaPoco("shaoxing wine", 1, "ml"), true);
    assert.equal(usaPoco("fish sauce", 1, "tsp"), true);
    assert.equal(usaPoco("shaoxing wine", 100, "ml"), false);
    assert.equal(usaPoco("white wine", 1, "cup"), false);
    // Los básicos se tienen o se gastan igual, y las especias siempre se usan de a poco
    assert.equal(usaPoco("sugar", 1, "tsp", "Baking"), false);
    assert.equal(usaPoco("flour", 1, "tbsp", "Baking"), false);
    assert.equal(usaPoco("cornstarch", 1, "tsp", "Baking"), false);
    assert.equal(usaPoco("cardamom", 1, "tsp", "Spices and Seasonings"), false);
    assert.equal(usaPoco("oyster sauce", 5, "servings"), false);
});

caso("lo agregado a mano va al final de la lista, con su estado", () => {
    const deRecetas = { ingredientes: [{ clave: "garlic", nombre: "Ajo", pasillo: "Verdulería" }], marcadas: ["garlic"], ocultas: ["salt"] };
    const lista = sumarPropios(deRecetas, [{ nombre: "Papel", estado: "pendiente", orden: 0 }, { nombre: "Pan", estado: "marcada", orden: 1 }, { nombre: "Velas", estado: "oculta", orden: 2 }]);
    assert.deepEqual(lista.ingredientes.map(({ nombre, pasillo }) => [nombre, pasillo]), [["Ajo", "Verdulería"], ["Papel", "Lo tuyo"], ["Pan", "Lo tuyo"], ["Velas", "Lo tuyo"]]);
    assert.deepEqual([lista.marcadas, lista.ocultas], [["garlic", "tuyo:Pan"], ["salt", "tuyo:Velas"]]);
    // Nunca es de "Seguro ya tenés", ni lo que se compró de una receta con el mismo nombre
    assert.equal(separarDespensa(lista.ingredientes, { ...lista, faltan: [] }).despensa.length, 0);
});

caso("lo que se comparte: por pasillo, lo agregado a mano primero, con cantidades y sin recetas", () => {
    const pendientes = [
        { nombre: "ajo", pasillo: "Verdulería", comprar: "2 cabezas", recetas: ["Pasta"] },
        { nombre: "Cilantro", pasillo: "Verdulería", comprar: "", recetas: ["Pollo"] },
        { nombre: "Pollo", pasillo: "Carnicería", comprar: "1,5 kg", recetas: ["Pollo"] },
        { nombre: "papel higiénico", pasillo: "Lo tuyo", recetas: [] },
    ];
    assert.equal(textoParaCompartir("2026-12-28", pendientes), "Compras · 28 dic al 3 ene\n\nLo tuyo\n- Papel higiénico\n\nVerdulería\n- Ajo: 2 cabezas\n- Cilantro\n\nCarnicería\n- Pollo: 1,5 kg");
    assert.equal(textoParaCompartir("2026-12-28", pendientes.slice(0, 1), "Faltan los ingredientes de 1 receta."), "Compras · 28 dic al 3 ene\n\nVerdulería\n- Ajo: 2 cabezas\n\nFaltan los ingredientes de 1 receta.");
});

console.log(fallas === 0 ? "\nTodo bien" : `\n${fallas} caso(s) con fallas`);
process.exit(fallas === 0 ? 0 : 1);
