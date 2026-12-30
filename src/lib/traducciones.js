// Vocabulario fijo de Spoonacular en español. El contenido de las recetas
// (títulos, ingredientes, pasos) queda en inglés: Spoonacular no lo ofrece en español.

// Pasillos del supermercado (campo "aisle" de los ingredientes), en el orden en que se recorren: así salen en la
// lista de compras
export const PASILLOS = {
    "produce": "Verdulería",
    "meat": "Carnicería",
    "seafood": "Pescadería",
    "milk, eggs, other dairy": "Lácteos y huevos",
    "cheese": "Quesos",
    "refrigerated": "Refrigerados",
    "bakery/bread": "Panadería",
    "pasta and rice": "Pastas y arroz",
    "canned and jarred": "Enlatados y conservas",
    "oil, vinegar, salad dressing": "Aceites y vinagres",
    "condiments": "Aderezos y salsas",
    "spices and seasonings": "Especias y condimentos",
    "ethnic foods": "Comidas del mundo",
    "baking": "Repostería",
    "cereal": "Cereales",
    "nut butters, jams, and honey": "Untables y mermeladas",
    "nuts": "Nueces y semillas",
    "dried fruits": "Pasas y frutas desecadas",
    "tea and coffee": "Té y café",
    "sweet snacks": "Golosinas",
    "savory snacks": "Snacks salados",
    "health foods": "Dietética",
    "gluten free": "Sin TACC",
    "gourmet": "Gourmet",
    "grilling supplies": "Parrilla",
    "beverages": "Bebidas",
    "alcoholic beverages": "Bebidas alcohólicas",
    "frozen": "Congelados",
    "homemade": "Casero",
    "online": "Online",
    "not in grocery store": "Fuera del súper",
};

// Tipos de plato (dishTypes) y cocinas (cuisines)
export const CATEGORIAS = {
    "antipasti": "antipasto",
    "antipasto": "antipasto",
    "appetizer": "entrada",
    "beverage": "bebida",
    "bread": "pan",
    "breakfast": "desayuno",
    "brunch": "brunch",
    "condiment": "condimento",
    "dessert": "postre",
    "dinner": "cena",
    "dip": "dip",
    "drink": "bebida",
    "fingerfood": "para picar",
    "hor d'oeuvre": "bocadito",
    "lunch": "almuerzo",
    "main course": "plato principal",
    "main dish": "plato principal",
    "marinade": "marinada",
    "morning meal": "desayuno",
    "salad": "ensalada",
    "sauce": "salsa",
    "side dish": "guarnición",
    "snack": "snack",
    "soup": "sopa",
    "spread": "untable",
    "starter": "entrada",
    "african": "africana",
    "american": "estadounidense",
    "asian": "asiática",
    "british": "británica",
    "cajun": "cajún",
    "caribbean": "caribeña",
    "chinese": "china",
    "eastern european": "de Europa del Este",
    "english": "inglesa",
    "european": "europea",
    "french": "francesa",
    "german": "alemana",
    "greek": "griega",
    "indian": "india",
    "irish": "irlandesa",
    "italian": "italiana",
    "japanese": "japonesa",
    "jewish": "judía",
    "korean": "coreana",
    "latin american": "latinoamericana",
    "mediterranean": "mediterránea",
    "mexican": "mexicana",
    "middle eastern": "de Medio Oriente",
    "nordic": "nórdica",
    "scottish": "escocesa",
    "southern": "sureña",
    "spanish": "española",
    "thai": "tailandesa",
    "vietnamese": "vietnamita",
};

// Si la palabra no está en el diccionario, queda como viene
export function traducir(diccionario, texto) {
    return diccionario[texto.trim().toLowerCase()] ?? texto;
}

// "plato principal, almuerzo"; sin repetidos (main course y main dish son lo mismo)
export function traducirCategorias(lista) {
    if (!lista?.length) return "Sin categoría";
    return [...new Set(lista.map(categoria => traducir(CATEGORIAS, categoria)))].join(", ");
}
