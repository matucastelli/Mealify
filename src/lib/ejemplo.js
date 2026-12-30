// El plan de ejemplo: el de la portada y el que se recorre sin cuenta. De Spoonacular solo usa el id, para la foto
// y para abrir la receta: no deja guardar lo demás. Los nombres cortos, las cantidades y las calorías (aproximadas,
// de esas cantidades) son nuestros, así que la receta abierta puede decir algo un poco distinto
import { DIAS } from "./constantes.js";
import { armarListaCompras, porcionesEnElPlan, separarDespensa } from "./listaCompras.js";
import { crearSimple } from "./simples.js";
import { crearPlanVacio } from "./storage.js";

// Cada ingrediente: [nombre en inglés (ver ingredientes.js), pasillo, cantidad, unidad]
const crearReceta = (id, title, servings, [calorias, proteinas, grasas, carbohidratos], ingredientes) => ({
    id,
    title,
    servings,
    image: `https://img.spoonacular.com/recipes/${id}-240x150.jpg`,
    macros: { calorias, proteinas, grasas, carbohidratos },
    extendedIngredients: ingredientes.map(([name, aisle, amount, unitShort = ""]) => ({ name, aisle, measures: { metric: { amount, unitShort } } })),
});

const ARROZ = crearReceta(665781, "Arroz con zucchini", 2, [240, 5, 5, 42], [
    ["rice", "Pasta and Rice", 90, "g"],
    ["zucchini", "Produce", 1],
    ["onion", "Produce", 0.5],
    ["garlic", "Produce", 2, "cloves"],
    ["chicken broth", "Canned and Jarred", 300, "ml"],
    ["olive oil", "Oil, Vinegar, Salad Dressing", 10, "ml"],
    ["paprika", "Spices and Seasonings", 1, "tsp"],
]);

const PASTA = crearReceta(716429, "Pasta con coliflor y ajo", 2, [550, 19, 15, 82], [
    ["pasta", "Pasta and Rice", 170, "g"],
    ["cauliflower", "Produce", 200, "g"],
    ["garlic", "Produce", 4, "cloves"],
    ["scallions", "Produce", 3],
    ["butter", "Milk, Eggs, Other Dairy", 20, "g"],
    ["cheese", "Cheese", 30, "g"],
    ["bread crumbs", "Pasta and Rice", 30, "g"],
    ["white wine", "Alcoholic Beverages", 30, "ml"],
    ["salt", "Spices and Seasonings", 1, "tsp"],
]);

const POLLO_ASIATICO = crearReceta(632810, "Pollo al estilo asiático", 4, [325, 29, 7, 36], [
    ["chicken breasts", "Meat", 2],
    ["pineapple chunks", "Canned and Jarred", 400, "g"],
    ["bell pepper", "Produce", 1],
    ["onion", "Produce", 1],
    ["soy sauce", "Ethnic Foods", 30, "ml"],
    ["brown sugar", "Baking", 50, "g"],
    ["cornstarch", "Baking", 15, "g"],
    ["vinegar", "Oil, Vinegar, Salad Dressing", 60, "ml"],
    ["oil", "Oil, Vinegar, Salad Dressing", 15, "ml"],
]);

const POLLO_PARRILLA = crearReceta(634476, "Pollo a la parrilla", 4, [470, 35, 28, 16], [
    ["chicken pieces", "Meat", 1100, "g"],
    ["ketchup", "Condiments", 60, "ml"],
    ["brown sugar", "Baking", 40, "g"],
    ["soy sauce", "Ethnic Foods", 30, "ml"],
    ["worcestershire sauce", "Condiments", 30, "ml"],
    ["mustard", "Condiments", 5, "ml"],
]);

const EMPANADILLAS = crearReceta(638693, "Empanadillas chinas", 24, [130, 4, 5, 15], [
    ["ground pork", "Meat", 300, "g"],
    ["dumpling wrappers", "Ethnic Foods", 24],
    ["water chestnuts", "Ethnic Foods", 100, "g"],
    ["scallions", "Produce", 2],
    ["soy sauce", "Ethnic Foods", 10, "ml"],
    ["oil", "Oil, Vinegar, Salad Dressing", 60, "ml"],
]);

const POLLO_BALTI = crearReceta(633959, "Pollo al estilo Balti", 5, [500, 34, 12, 60], [
    ["chicken breasts", "Meat", 3],
    ["rice", "Pasta and Rice", 350, "g"],
    ["bell pepper", "Produce", 2],
    ["onion", "Produce", 1],
    ["oil", "Oil, Vinegar, Salad Dressing", 45, "ml"],
    ["curry powder", "Spices and Seasonings", 2, "tsp"],
]);

const MANZANA = crearReceta(633548, "Gajos de manzana con canela", 1, [125, 0, 0, 33], [
    ["apple", "Produce", 1],
    ["brown sugar", "Baking", 8, "g"],
    ["cinnamon", "Spices and Seasonings", 1, "tsp"],
]);

// Las de la portada, en el orden en que se suman al tocar "+"
export const RECETAS_PORTADA = [ARROZ, PASTA, POLLO_ASIATICO, POLLO_PARRILLA, EMPANADILLAS, POLLO_BALTI];

export const recetasEjemplo = new Map([...RECETAS_PORTADA, MANZANA].map(receta => [String(receta.id), receta]));

const item = ({ id }, porciones = 1) => ({ id: String(id), porciones });

const SEMANA = {
    lunes: { desayuno: crearSimple("tostadas-queso"), almuerzo: item(ARROZ), merienda: crearSimple("yogur-natural"), cena: item(POLLO_ASIATICO) },
    martes: { desayuno: item(MANZANA), almuerzo: item(EMPANADILLAS, 3), merienda: crearSimple("banana"), cena: item(POLLO_PARRILLA) },
    miercoles: { desayuno: crearSimple("cafe-con-leche"), almuerzo: item(POLLO_PARRILLA), cena: item(PASTA) },
    jueves: { desayuno: crearSimple("yogur-natural"), almuerzo: item(PASTA), merienda: crearSimple("licuado-banana"), cena: item(POLLO_BALTI) },
    viernes: { desayuno: crearSimple("tostadas-queso"), almuerzo: item(POLLO_BALTI), cena: item(EMPANADILLAS, 4) },
    sabado: { desayuno: item(MANZANA), almuerzo: item(POLLO_ASIATICO), merienda: crearSimple("alfajor"), cena: item(ARROZ) },
    domingo: { desayuno: crearSimple("cafe-con-leche"), almuerzo: item(POLLO_PARRILLA), cena: item(PASTA) },
};

export function crearPlanEjemplo() {
    const plan = crearPlanVacio();
    DIAS.forEach(({ valor }) => Object.entries(SEMANA[valor]).forEach(([franja, comida]) => plan[valor][franja].push(comida)));
    return plan;
}

export function comprasDelEjemplo(plan, personas) {
    const enElPlan = porcionesEnElPlan(plan);
    return armarListaCompras([...enElPlan.keys()].map(id => recetasEjemplo.get(id)), [], { enElPlan, personas });
}

// Lo que hay que comprar para una comida de cada receta, para dos personas: [{ clave, nombre, comprar }]
export function comprasDePortada(recetas) {
    // Una empanadilla sola no es una comida
    const enElPlan = new Map(recetas.map(receta => [String(receta.id), [receta === EMPANADILLAS ? 4 : 1]]));
    const lista = armarListaCompras(recetas, [], { enElPlan, personas: 2 });
    return separarDespensa(lista, { marcadas: [], ocultas: [], faltan: [] }).paraComprar;
}
