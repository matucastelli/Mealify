// Nombres de los ingredientes. Spoonacular manda en `name` cosas como "tsp paprika" o "flour to
// dust", y la traducción automática, sin contexto, da "petróleo" para "oil". Acá se limpian, se
// juntan los sinónimos y se traducen los más comunes.

// [clave, nombre, ...otros nombres de lo mismo]. No hace falta poner singular y plural.
// La clave queda guardada en lo tildado: si se cambia, dejar la anterior como sinónimo.
// "gluten free", "low fat" y parecidos no son sinónimos: son otro producto
const INGREDIENTES = [
    // Almacén
    ["oil", "Aceite", "vegetable oil", "cooking oil", "canola oil", "sunflower oil", "corn oil", "neutral oil"],
    ["olive oil", "Aceite de oliva", "extra virgin olive oil", "extra-virgin olive oil", "virgin olive oil", "light olive oil"],
    ["sesame oil", "Aceite de sésamo", "toasted sesame oil", "dark sesame oil"],
    ["coconut oil", "Aceite de coco"],
    ["peanut oil", "Aceite de maní"],
    ["cooking spray", "Rocío vegetal", "nonstick cooking spray", "non-stick cooking spray"],
    ["vinegar", "Vinagre", "white vinegar", "distilled white vinegar"],
    ["apple cider vinegar", "Vinagre de manzana", "cider vinegar"],
    ["balsamic vinegar", "Aceto balsámico"],
    ["red wine vinegar", "Vinagre de vino tinto"],
    ["white wine vinegar", "Vinagre de vino blanco"],
    ["rice vinegar", "Vinagre de arroz", "rice wine vinegar"],
    ["salt", "Sal", "sea salt", "kosher salt", "table salt", "fine salt", "coarse salt", "fine sea salt", "coarse sea salt"],
    ["salt and pepper", "Sal y pimienta", "salt & pepper", "salt and black pepper"],
    ["sugar", "Azúcar", "white sugar", "granulated sugar", "fine sugar", "caster sugar"],
    ["brown sugar", "Azúcar negra", "light brown sugar", "dark brown sugar"],
    ["powdered sugar", "Azúcar impalpable", "confectioners sugar", "confectioners' sugar", "icing sugar"],
    ["flour", "Harina", "all purpose flour", "all-purpose flour", "plain flour", "white flour", "wheat flour"],
    ["whole wheat flour", "Harina integral"],
    ["self raising flour", "Harina leudante", "self-raising flour", "self rising flour", "self-rising flour"],
    ["cornstarch", "Maicena", "corn starch", "cornflour"],
    ["cornmeal", "Harina de maíz"],
    ["bread crumbs", "Pan rallado", "breadcrumbs", "dry bread crumbs", "whole wheat bread crumbs"],
    ["panko", "Panko", "panko bread crumbs", "panko breadcrumbs"],
    ["baking powder", "Polvo de hornear"],
    ["baking soda", "Bicarbonato de sodio", "bicarbonate of soda"],
    ["yeast", "Levadura", "active dry yeast", "dry yeast", "instant yeast"],
    ["vanilla extract", "Esencia de vainilla", "vanilla", "pure vanilla extract", "vanilla essence"],
    ["cocoa powder", "Cacao en polvo", "unsweetened cocoa powder", "cocoa"],
    ["chocolate chips", "Chips de chocolate", "semisweet chocolate chips", "semi sweet chocolate chips"],
    ["dark chocolate", "Chocolate amargo"],
    ["rice", "Arroz", "white rice", "long grain rice", "long-grain rice", "long grained rice", "long grain white rice", "cooked rice"],
    ["brown rice", "Arroz integral"],
    ["basmati rice", "Arroz basmati"],
    ["jasmine rice", "Arroz jazmín"],
    ["arborio rice", "Arroz arborio"],
    ["pasta", "Pasta", "dry pasta", "dried pasta"],
    ["spaghetti", "Espaguetis"],
    ["noodles", "Fideos"],
    ["egg noodles", "Fideos al huevo"],
    ["oats", "Avena", "rolled oats", "old fashioned oats", "quick oats", "oatmeal"],
    ["quinoa", "Quinoa"],
    ["couscous", "Cuscús"],
    ["lentils", "Lentejas"],
    ["chickpeas", "Garbanzos", "garbanzo beans", "canned chickpeas"],
    ["beans", "Porotos"],
    ["black beans", "Porotos negros", "canned black beans"],
    ["kidney beans", "Porotos colorados", "red kidney beans"],
    ["white beans", "Porotos blancos", "cannellini beans"],
    ["honey", "Miel"],
    ["maple syrup", "Jarabe de arce", "pure maple syrup"],
    ["jam", "Mermelada"],
    ["peanut butter", "Manteca de maní", "creamy peanut butter"],
    ["peanuts", "Maní", "roasted peanuts"],
    ["almonds", "Almendras", "slivered almonds"],
    ["walnuts", "Nueces"],
    ["pecans", "Nueces pecán"],
    ["cashews", "Castañas de cajú", "cashew nuts"],
    ["pine nuts", "Piñones"],
    ["raisins", "Pasas de uva"],
    ["sesame seeds", "Semillas de sésamo", "toasted sesame seeds"],
    ["chia seeds", "Semillas de chía"],
    ["shredded coconut", "Coco rallado", "coconut flakes", "desiccated coconut"],
    ["coconut milk", "Leche de coco", "canned coconut milk"],
    ["chicken broth", "Caldo de pollo", "chicken stock"],
    ["beef broth", "Caldo de carne", "beef stock"],
    ["vegetable broth", "Caldo de verduras", "vegetable stock"],
    ["tomato sauce", "Salsa de tomate"],
    ["tomato paste", "Extracto de tomate"],
    ["canned tomatoes", "Tomates en lata", "canned diced tomatoes", "canned crushed tomatoes"],
    ["olives", "Aceitunas"],
    ["black olives", "Aceitunas negras"],
    ["green olives", "Aceitunas verdes"],
    ["capers", "Alcaparras"],
    ["pineapple chunks", "Ananá en trozos", "canned pineapple"],
    ["dumpling wrappers", "Tapas para dumplings"],
    ["tortillas", "Tortillas"],
    ["corn tortillas", "Tortillas de maíz"],
    ["flour tortillas", "Tortillas de harina"],
    ["bread", "Pan", "white bread"],
    ["water chestnuts", "Castañas de agua", "canned water chestnuts"],

    // Salsas y aderezos
    ["soy sauce", "Salsa de soja", "light soy sauce"],
    ["ketchup", "Ketchup", "catsup", "tomato ketchup"],
    ["mustard", "Mostaza", "yellow mustard"],
    ["dijon mustard", "Mostaza de Dijon"],
    ["mayonnaise", "Mayonesa", "mayo"],
    ["worcestershire sauce", "Salsa inglesa", "worcestershire"],
    ["fish sauce", "Salsa de pescado"],
    ["oyster sauce", "Salsa de ostras"],
    ["hot sauce", "Salsa picante"],
    ["bbq sauce", "Salsa barbacoa", "barbecue sauce"],
    ["gravy", "Salsa de carne"],

    // Especias (ver ESPECIAS)
    ["pepper", "Pimienta", "ground pepper", "black pepper", "ground black pepper", "peppercorns", "black peppercorns"],
    ["white pepper", "Pimienta blanca", "ground white pepper"],
    ["pepper flakes", "Ají molido", "red pepper flakes", "crushed red pepper", "crushed red pepper flakes", "chili flakes", "chilli flakes"],
    ["cayenne pepper", "Pimienta de Cayena", "cayenne", "ground cayenne pepper"],
    ["chili powder", "Chile en polvo", "chilli powder"],
    ["paprika", "Pimentón", "sweet paprika"],
    ["smoked paprika", "Pimentón ahumado"],
    ["cumin", "Comino", "ground cumin"],
    ["coriander", "Coriandro", "ground coriander", "coriander seeds"],
    ["turmeric", "Cúrcuma", "ground turmeric", "turmeric powder"],
    ["curry powder", "Curry en polvo", "curry"],
    ["garam masala", "Garam masala"],
    ["cinnamon", "Canela", "ground cinnamon"],
    ["cinnamon stick", "Canela en rama"],
    ["nutmeg", "Nuez moscada", "ground nutmeg"],
    ["cloves", "Clavo de olor", "ground cloves", "whole cloves"],
    ["cardamom", "Cardamomo", "ground cardamom"],
    ["ground ginger", "Jengibre en polvo", "ginger powder"],
    ["garlic powder", "Ajo en polvo"],
    ["onion powder", "Cebolla en polvo"],

    // Hierbas
    ["oregano", "Orégano", "dried oregano"],
    ["basil", "Albahaca", "basil leaves"],
    ["dried basil", "Albahaca seca"],
    ["thyme", "Tomillo", "dried thyme", "thyme leaves"],
    ["rosemary", "Romero", "dried rosemary"],
    ["bay leaves", "Laurel", "bay leaf"],
    ["sage", "Salvia", "sage leaves"],
    ["dill", "Eneldo"],
    ["parsley", "Perejil", "flat leaf parsley", "italian parsley", "parsley leaves"],
    ["cilantro", "Cilantro", "cilantro leaves", "coriander leaves"],
    ["mint", "Menta", "mint leaves"],
    ["chives", "Ciboulette"],

    // Verduras y frutas
    ["garlic", "Ajo", "garlic cloves", "clove garlic", "cloves garlic"],
    // "1 taza de aros de cebolla finos": es cebolla cortada, no los fritos
    ["onion", "Cebolla", "yellow onion", "white onion", "brown onion", "onion rings"],
    ["red onion", "Cebolla morada"],
    ["scallions", "Cebolla de verdeo", "green onions", "spring onions"],
    ["leek", "Puerro"],
    ["shallot", "Echalote"],
    ["bell pepper", "Morrón", "bell peppers", "peppers", "sweet pepper"],
    ["green pepper", "Morrón verde", "green bell pepper"],
    ["red pepper", "Morrón rojo", "red bell pepper"],
    ["yellow pepper", "Morrón amarillo", "yellow bell pepper"],
    ["chili pepper", "Ají picante", "chilies", "chile pepper", "red chili", "green chili", "hot pepper"],
    ["jalapeno", "Jalapeño", "jalapeno pepper", "jalapeño", "jalapeño pepper"],
    ["tomato", "Tomate", "roma tomato", "plum tomato"],
    ["cherry tomatoes", "Tomates cherry", "grape tomatoes"],
    ["potato", "Papa", "russet potato"],
    ["sweet potato", "Batata"],
    ["carrot", "Zanahoria", "baby carrots"],
    ["celery", "Apio", "celery stalk", "celery ribs"],
    ["zucchini", "Zucchini (zapallito largo)", "courgette"],
    ["pumpkin", "Zapallo"],
    ["butternut squash", "Zapallo anco"],
    ["pumpkin puree", "Puré de zapallo", "canned pumpkin"],
    ["eggplant", "Berenjena", "aubergine"],
    ["cucumber", "Pepino"],
    ["cauliflower", "Coliflor", "cauliflower florets"],
    ["broccoli", "Brócoli", "broccoli florets"],
    ["cabbage", "Repollo", "green cabbage"],
    ["red cabbage", "Repollo colorado"],
    ["brussels sprouts", "Repollitos de Bruselas"],
    ["spinach", "Espinaca", "baby spinach", "spinach leaves"],
    ["swiss chard", "Acelga", "chard"],
    ["arugula", "Rúcula"],
    ["kale", "Kale"],
    ["lettuce", "Lechuga", "romaine lettuce", "lettuce leaves"],
    ["asparagus", "Espárragos"],
    ["artichoke", "Alcaucil"],
    ["beet", "Remolacha", "beetroot"],
    ["radish", "Rabanitos"],
    ["mushrooms", "Champiñones", "button mushrooms", "white mushrooms"],
    ["green beans", "Chauchas"],
    ["peas", "Arvejas", "green peas", "frozen peas"],
    ["corn", "Choclo", "corn kernels", "sweet corn"],
    ["avocado", "Palta"],
    ["ginger", "Jengibre", "ginger root", "gingerroot"],
    ["lemon", "Limón"],
    ["lemon juice", "Jugo de limón", "juice of lemon"],
    ["lemon zest", "Ralladura de limón", "lemon peel", "lemon rind"],
    ["lime", "Lima"],
    ["lime juice", "Jugo de lima"],
    ["orange", "Naranja"],
    ["orange juice", "Jugo de naranja"],
    ["apple", "Manzana", "granny smith apple"],
    ["banana", "Banana"],
    ["strawberries", "Frutillas"],
    ["blueberries", "Arándanos"],
    ["raspberries", "Frambuesas"],
    ["peach", "Durazno"],
    ["apricot", "Damasco"],
    ["pear", "Pera"],
    ["grapes", "Uvas"],
    ["mango", "Mango"],
    ["pineapple", "Ananá"],
    ["coconut", "Coco"],

    // Carnes y pescados
    ["chicken", "Pollo"],
    ["chicken breast", "Pechuga de pollo", "chicken breast halves", "chicken breast fillets"],
    ["chicken thighs", "Muslos de pollo"],
    ["chicken wings", "Alitas de pollo"],
    ["whole chicken", "Pollo entero"],
    ["chicken pieces", "Pollo en presas"],
    ["ground chicken", "Pollo picado"],
    ["beef", "Carne de vaca"],
    ["ground beef", "Carne picada", "lean ground beef", "minced beef", "minced meat", "beef mince"],
    ["pork", "Carne de cerdo"],
    ["ground pork", "Carne de cerdo picada", "minced pork"],
    ["pork chops", "Costillas de cerdo"],
    ["lamb", "Cordero"],
    ["ground turkey", "Pavo picado"],
    ["bacon", "Panceta", "bacon slices", "bacon strips"],
    ["ham", "Jamón"],
    ["shrimp", "Camarones", "prawns"],
    ["salmon", "Salmón", "salmon fillets"],
    ["tuna", "Atún"],
    ["canned tuna", "Atún en lata"],

    // Lácteos y huevos
    ["eggs", "Huevos"],
    ["egg whites", "Claras de huevo"],
    ["egg yolks", "Yemas de huevo"],
    ["butter", "Manteca", "unsalted butter", "salted butter", "sweet butter"],
    ["milk", "Leche", "whole milk", "2% milk"],
    ["skim milk", "Leche descremada", "nonfat milk"],
    ["buttermilk", "Suero de leche"],
    ["almond milk", "Leche de almendras"],
    ["cream", "Crema de leche", "heavy cream", "whipping cream", "heavy whipping cream", "double cream"],
    ["sour cream", "Crema agria"],
    ["cream cheese", "Queso crema"],
    ["yogurt", "Yogur", "plain yogurt", "natural yogurt"],
    ["greek yogurt", "Yogur griego", "plain greek yogurt"],
    ["cheese", "Queso"],
    ["parmesan cheese", "Queso parmesano", "parmesan", "parmigiano reggiano"],
    ["mozzarella cheese", "Queso mozzarella", "mozzarella"],
    ["cheddar cheese", "Queso cheddar", "cheddar", "sharp cheddar cheese"],
    ["feta cheese", "Queso feta", "feta"],
    ["ricotta cheese", "Ricota", "ricotta"],

    // Bebidas
    ["water", "Agua", "hot water", "warm water", "lukewarm water", "cold water", "ice water", "boiling water", "tap water"],
    ["white wine", "Vino blanco", "dry white wine"],
    ["red wine", "Vino tinto", "dry red wine"],
    ["shaoxing huatiao wine", "Vino de arroz chino", "shaoxing wine", "chinese rice wine", "chinese cooking wine"],
    ["beer", "Cerveza"],
];

const NOMBRES = new Map(INGREDIENTES.map(([clave, nombre]) => [clave, nombre]));

// Se compran por paquete aunque la receta las ponga en otro pasillo ("tsp paprika" llega en Verdulería)
const claves = INGREDIENTES.map(([clave]) => clave);
const ESPECIAS = new Set(claves.slice(claves.indexOf("pepper"), claves.indexOf("oregano")));
export const esEspeciaConocida = (clave) => ESPECIAS.has(clave);

// Lo que casi siempre hay en casa: en la lista de compras va aparte, en "Seguro ya tenés". Un aceite de
// sésamo o un vinagre de arroz no
const COMUNES = new Set([
    "oil", "olive oil", "cooking spray", "salt", "salt and pepper", "pepper",
    "vinegar", "apple cider vinegar", "balsamic vinegar", "red wine vinegar", "white wine vinegar",
]);
const ESPECIAS_RARAS = new Set(["garam masala", "cardamom", "sesame seeds"]);
// En ml o g sumados: con más que esto puede no alcanzar lo que hay, y va en la lista común
const MUCHO = 250;
const MUCHA_ESPECIA = 60;

// `esEspecia`: también por el pasillo (el orégano seco llega en el de especias y el fresco, en Verdulería).
// Una especia que no está en el diccionario no es de las comunes
export function esDeDespensa(clave, { esEspecia, totales }) {
    const peso = totales.g + totales.ml;
    // "3 unidades" de aceite son botellas
    if (COMUNES.has(clave)) return peso <= MUCHO && totales.u === 0;
    return esEspecia && NOMBRES.has(clave) && !ESPECIAS_RARAS.has(clave) && peso <= MUCHA_ESPECIA;
}

const CLAVES = new Map(INGREDIENTES.flatMap(([clave, , ...sinonimos]) => [clave, ...sinonimos].map(nombre => [nombre, clave])));

// Lo que sobra adelante y atrás. Se saca de a una parte, y solo si el nombre todavía no se conoce:
// por eso "minced beef" llega a ser carne picada y "shredded coconut", coco rallado
const SOBRAS = [
    /^(?:\d+(?:[.,/]\d+)?|[¼½¾⅓⅔⅛])\s+/,
    /^(?:tsps?|tbsps?|teaspoons?|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|kg|g|grams?|ml)\b\.?\s+/,
    /^(?:couple|pinch(?:es)?|dash(?:es)?|handfuls?|bunch(?:es)?|sprigs?|cloves?|pieces?|slices?|cans?|packages?|splash|drizzle)\s+of\s+/,
    /^(?:of|a|an|some)\s+/,
    /,?\s+(?:to (?:dust|taste|serve|garnish|cover)|(?:as|if) needed|for (?:deep )?(?:frying|cooking|garnish|garnishing|serving|dusting|greasing|brushing|sprinkling))$/,
    /,?\s+(?:dissolved?|mixed) (?:in|with) .+$/,
    /,\s*(?:finely |roughly |thinly |freshly )?(?:chopped|minced|sliced|grated|shredded|peeled|melted|softened|divided|optional)$/,
    /^(?:firmly|lightly|packed|freshly|finely|roughly|coarsely|thinly|cracked|chopped|minced|sliced|grated|shredded|peeled|melted|softened)\s+/,
    /^(?:boned and skinned|boneless,? (?:and )?skinless|skinless,? (?:and )?boneless|boneless|skinless)\s+/,
    /^(?:fresh|ripe|organic|extra large|large|medium|small)\s+/,
];

// Nombres que solo dicen la forma: de qué son está en `originalName` ("Strips, Green Pepper")
const FORMA = "strips|pieces|chunks|slices|halves|cubes|rings|florets|wedges|fillets";
const SOLO_FORMA = new RegExp(`^(?:${FORMA})$`);
const FORMAS = new RegExp(`\\b(?:${FORMA})\\b`, "g");

function buscarClave(nombre) {
    const formas = [
        nombre,
        nombre.replace(/s$/, ""),
        nombre.replace(/es$/, ""),
        nombre.replace(/ies$/, "y"),
        `${nombre}s`,
        `${nombre}es`,
        nombre.replace(/y$/, "ies"),
    ];
    return CLAVES.get(formas.find(forma => CLAVES.has(forma)));
}

const ordenar = (texto) => texto.toLowerCase().replace(/\s+/g, " ").trim();

// Nombre en inglés → clave de la lista de compras. Con una clave ya limpia, devuelve la misma.
// `original` es el texto de la receta en inglés, por si el nombre solo dice la forma
export function claveIngrediente(nombreIngles, original = "") {
    let nombre = ordenar(nombreIngles);

    if (SOLO_FORMA.test(nombre)) {
        const resto = ordenar(original.toLowerCase().replace(FORMAS, " ")).replace(/^[\s,]+|[\s,]+$/g, "");
        return resto ? claveIngrediente(resto) : nombre;
    }

    // Un pollo entero y 500 g de pollo son dos compras distintas
    if (nombre === "chicken" && /\bwhole\b/i.test(original)) return "whole chicken";

    for (;;) {
        const conocida = buscarClave(nombre);
        if (conocida) return conocida;
        const limpio = SOBRAS.reduce((texto, sobra) => texto === nombre ? texto.replace(sobra, "") : texto, nombre).trim();
        if (!limpio || limpio === nombre) return nombre;
        nombre = limpio;
    }
}

// Lo que no está en el diccionario queda con la traducción que vino de la receta
export function nombreIngrediente(clave, nombreEs) {
    return NOMBRES.get(clave) ?? (nombreEs || clave);
}

// El agua sale de la canilla
export function seCompra(clave) {
    return clave !== "water";
}

// Lo tildado y lo oculto guardado con nombres de antes, sin repetidos
export function actualizarClaves(claves) {
    return [...new Set(claves.map(clave => claveIngrediente(clave)))];
}
