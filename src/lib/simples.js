// Cosas que se comen sin receta (una banana, un yogur). Valores por porción, la que dice el nombre.
// Fuentes:
// - "USDA 173944": ese alimento en FoodData Central (https://fdc.nal.usda.gov, dominio público), con
//   el peso de porción que da la misma tabla. Al café con leche solo se le cuenta la leche.
// - "etiquetas (51)": el valor del medio de tantas etiquetas de productos de Argentina, en Open Food
//   Facts (https://world.openfoodfacts.org, licencia ODbL), consultadas en diciembre de 2026.
// Si un valor no se puede confirmar, no va: se puede escribir a mano (el mate: no hay una fuente para el cebado).
// `tambien`: con qué otro nombre se lo busca
export const SIMPLES = [
    { clave: "banana", nombre: "Banana", calorias: 105, proteinas: 1.3, grasas: 0.4, carbohidratos: 27, fuente: "USDA 173944, 118 g" },
    { clave: "yogur-natural", nombre: "Yogur natural", calorias: 104, proteinas: 5.9, grasas: 5.5, carbohidratos: 7.9, fuente: "USDA 171284, 170 g" },
    { clave: "tostadas-queso", nombre: "2 tostadas con queso", calorias: 226, proteinas: 10.6, grasas: 9.7, carbohidratos: 24.1, fuente: "USDA 174925, 44 g + USDA 170849, 28 g" },
    { clave: "almendras", nombre: "Puñado de almendras", calorias: 162, proteinas: 5.9, grasas: 14, carbohidratos: 6, fuente: "USDA 170567, 28 g" },
    { clave: "alfajor", nombre: "Alfajor", calorias: 200, proteinas: 3.2, grasas: 7.5, carbohidratos: 30, fuente: "etiquetas (51), 50 g" },
    { clave: "manzana", nombre: "Manzana", calorias: 95, proteinas: 0.5, grasas: 0.3, carbohidratos: 25.1, fuente: "USDA 171688, 182 g" },
    { clave: "cafe-con-leche", nombre: "Café con leche, sin azúcar", calorias: 92, proteinas: 4.7, grasas: 4.9, carbohidratos: 7.2, fuente: "USDA 171265, 150 g" },
    { clave: "galletitas-agua", nombre: "5 galletitas de agua", calorias: 130, proteinas: 3.5, grasas: 3.8, carbohidratos: 20.3, fuente: "etiquetas (2), 30 g" },
    { clave: "mandarina", nombre: "Mandarina", calorias: 47, proteinas: 0.7, grasas: 0.3, carbohidratos: 11.7, fuente: "USDA 169105, 88 g" },
    { clave: "naranja", nombre: "Naranja", calorias: 62, proteinas: 1.2, grasas: 0.2, carbohidratos: 15.4, fuente: "USDA 169097, 131 g" },
    { clave: "pera", nombre: "Pera", calorias: 101, proteinas: 0.6, grasas: 0.2, carbohidratos: 27.1, fuente: "USDA 169118, 178 g" },
    { clave: "durazno", nombre: "Durazno", calorias: 59, proteinas: 1.4, grasas: 0.4, carbohidratos: 14.3, fuente: "USDA 169928, 150 g" },
    { clave: "frutillas", nombre: "Taza de frutillas", calorias: 46, proteinas: 1, grasas: 0.4, carbohidratos: 11.1, fuente: "USDA 167762, 144 g" },
    { clave: "uvas", nombre: "Taza de uvas", calorias: 104, proteinas: 1.1, grasas: 0.2, carbohidratos: 27.3, fuente: "USDA 174683, 151 g" },
    { clave: "kiwi", nombre: "Kiwi", calorias: 42, proteinas: 0.8, grasas: 0.4, carbohidratos: 10.1, fuente: "USDA 168153, 69 g" },
    { clave: "ciruelas", nombre: "2 ciruelas", calorias: 61, proteinas: 0.9, grasas: 0.4, carbohidratos: 15.1, fuente: "USDA 169949, 132 g" },
    { clave: "anana", nombre: "Taza de ananá", calorias: 83, proteinas: 0.9, grasas: 0.2, carbohidratos: 21.6, fuente: "USDA 169124, 165 g" },
    { clave: "melon", nombre: "Taza de melón", calorias: 54, proteinas: 1.3, grasas: 0.3, carbohidratos: 13.1, fuente: "USDA 169092, 160 g" },
    { clave: "sandia", nombre: "Tajada de sandía", calorias: 86, proteinas: 1.7, grasas: 0.4, carbohidratos: 21.6, fuente: "USDA 167765, 286 g" },
    { clave: "palta", nombre: "Media palta", calorias: 160, proteinas: 2, grasas: 14.7, carbohidratos: 8.5, fuente: "USDA 171705, 100 g" },
    { clave: "nueces", nombre: "Puñado de nueces", calorias: 183, proteinas: 4.3, grasas: 18.3, carbohidratos: 3.8, fuente: "USDA 170187, 28 g" },
    { clave: "mani", nombre: "Puñado de maní sin sal", calorias: 164, proteinas: 6.8, grasas: 13.9, carbohidratos: 6, fuente: "USDA 173806, 28 g" },
    { clave: "cajues", nombre: "Puñado de castañas de cajú", calorias: 161, proteinas: 4.3, grasas: 13, carbohidratos: 9.2, fuente: "USDA 170571, 28 g" },
    { clave: "mix-frutos-secos", nombre: "Puñado de frutos secos mixtos", calorias: 170, proteinas: 5.5, grasas: 15, carbohidratos: 6.3, fuente: "USDA 170585, 28 g" },
    { clave: "pistachos", nombre: "Puñado de pistachos", calorias: 160, proteinas: 5.9, grasas: 12.8, carbohidratos: 7.9, fuente: "USDA 170185, 28 g" },
    { clave: "yogur-descremado", nombre: "Yogur natural descremado", calorias: 95, proteinas: 9.7, grasas: 0.3, carbohidratos: 13.1, fuente: "USDA 170887, 170 g" },
    { clave: "yogur-griego", nombre: "Yogur griego natural", calorias: 165, proteinas: 15.3, grasas: 8.5, carbohidratos: 6.8, fuente: "USDA 171304, 170 g" },
    { clave: "leche", nombre: "Vaso de leche entera", calorias: 122, proteinas: 6.3, grasas: 6.5, carbohidratos: 9.6, fuente: "USDA 171265, 200 g" },
    { clave: "licuado-banana", nombre: "Licuado de banana con leche", calorias: 227, proteinas: 7.6, grasas: 6.9, carbohidratos: 36.6, fuente: "USDA 173944, 118 g + USDA 171265, 200 g" },
    { clave: "jugo-naranja", nombre: "Vaso de jugo de naranja exprimido", calorias: 90, proteinas: 1.4, grasas: 0.4, carbohidratos: 20.8, fuente: "USDA 169098, 200 g" },
    { clave: "huevo-duro", nombre: "Huevo duro", calorias: 78, proteinas: 6.3, grasas: 5.3, carbohidratos: 0.6, fuente: "USDA 173424, 50 g" },
    { clave: "queso", nombre: "Feta de queso", calorias: 99, proteinas: 6.7, grasas: 7.9, carbohidratos: 0.2, fuente: "USDA 170849, 28 g" },
    { clave: "tostadas", nombre: "2 tostadas solas", calorias: 128, proteinas: 4, grasas: 1.8, carbohidratos: 24, fuente: "USDA 174925, 44 g" },
    { clave: "tostadas-mermelada", nombre: "2 tostadas con mermelada", calorias: 183, proteinas: 4, grasas: 1.8, carbohidratos: 37.8, fuente: "USDA 174925, 44 g + USDA 169641, 20 g" },
    { clave: "tostadas-dulce-de-leche", nombre: "2 tostadas con dulce de leche", calorias: 189, proteinas: 5.2, grasas: 3.1, carbohidratos: 35, fuente: "USDA 174925, 44 g + etiquetas (26), 20 g" },
    { clave: "tostada-palta", nombre: "Tostada con palta", calorias: 144, proteinas: 3, grasas: 8.2, carbohidratos: 16.3, fuente: "USDA 174925, 22 g + USDA 171705, 50 g" },
    { clave: "galletitas-dulces", nombre: "5 galletitas dulces", calorias: 114, proteinas: 2, grasas: 3, carbohidratos: 19.8, fuente: "USDA 171867, 28 g" },
    { clave: "galletitas-chips", nombre: "3 galletitas con chips de chocolate", calorias: 182, proteinas: 1.9, grasas: 9.1, carbohidratos: 24.2, fuente: "USDA 172716, 37 g" },
    { clave: "galletas-arroz", nombre: "2 galletas de arroz", calorias: 70, proteinas: 1.5, grasas: 0.5, carbohidratos: 14.7, fuente: "USDA 170250, 18 g" },
    { clave: "vainillas", nombre: "4 vainillas", calorias: 167, proteinas: 3, grasas: 1.9, carbohidratos: 33, fuente: "etiquetas (5), 45 g" },
    { clave: "budin", nombre: "Porción de budín", calorias: 227, proteinas: 3.4, grasas: 10, carbohidratos: 31.2, fuente: "etiquetas (22), 60 g" },
    { clave: "croissant", nombre: "Croissant", tambien: "medialunas", calorias: 231, proteinas: 4.7, grasas: 12, carbohidratos: 26.1, fuente: "USDA 174987, 57 g" },
    { clave: "dulce-de-leche", nombre: "Cucharada de dulce de leche", calorias: 62, proteinas: 1.2, grasas: 1.3, carbohidratos: 11, fuente: "etiquetas (26), 20 g" },
    { clave: "barra-cereal", nombre: "Barra de cereal", calorias: 118, proteinas: 2.5, grasas: 5, carbohidratos: 16.1, fuente: "USDA 167542, 25 g" },
    { clave: "pochoclo", nombre: "3 tazas de pochoclo sin azúcar", calorias: 92, proteinas: 2.9, grasas: 1, carbohidratos: 18.7, fuente: "USDA 170246, 24 g" },
    { clave: "papas-fritas", nombre: "Papas fritas de paquete (30 g)", calorias: 160, proteinas: 1.9, grasas: 10.2, carbohidratos: 16.1, fuente: "USDA 169677, 30 g" },
    { clave: "chocolate", nombre: "Chocolate con leche (25 g)", calorias: 134, proteinas: 1.9, grasas: 7.4, carbohidratos: 14.9, fuente: "USDA 167587, 25 g" },
    { clave: "chocolate-amargo", nombre: "Chocolate amargo (25 g)", calorias: 150, proteinas: 1.9, grasas: 10.7, carbohidratos: 11.5, fuente: "USDA 170273, 25 g" },
    { clave: "flan", nombre: "Flan casero", calorias: 222, proteinas: 6.9, grasas: 6.2, carbohidratos: 34.9, fuente: "USDA 167574, 153 g" },
    { clave: "helado", nombre: "Bocha de helado de vainilla", calorias: 137, proteinas: 2.3, grasas: 7.3, carbohidratos: 15.6, fuente: "USDA 167575, 66 g" },
];

export const MAXIMO_NOMBRE = 60;
export const MAXIMO_CALORIAS = 3000;

const normalizar = (texto) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

// Las que tienen todas las palabras buscadas, sin distinguir tildes ni mayúsculas
export function buscarSimples(texto) {
    const palabras = normalizar(texto).split(/\s+/);
    return SIMPLES.filter(({ nombre, tambien = "" }) => palabras.every(palabra => normalizar(`${nombre} ${tambien}`).includes(palabra)));
}

export const esSimple = (id) => id.startsWith("simple:");

// En la cuenta puede faltar el nombre: la base no lo exige
export const nombreSimple = (item) => item.simple?.nombre ?? "Colación";

// Los dos devuelven un item del plan. El nombre y los valores van con él: si la lista cambia, lo ya
// cargado no
export function crearSimple(clave) {
    const { nombre, calorias, proteinas, grasas, carbohidratos } = SIMPLES.find(simple => simple.clave === clave);
    return { id: `simple:${clave}`, porciones: 1, simple: { nombre, calorias, proteinas, grasas, carbohidratos } };
}

export function crearSimpleEscrito({ nombre, calorias }) {
    return { id: `simple:${crypto.randomUUID()}`, porciones: 1, simple: { nombre, calorias, proteinas: null, grasas: null, carbohidratos: null } };
}

// Lo escrito a mano: { valores, errores }. Las calorías son opcionales (null si no se saben)
export function validarSimple({ nombre, calorias }) {
    const errores = {};
    const valores = { nombre: nombre.trim().replace(/\s+/g, " "), calorias: null };
    if (valores.nombre === "") errores.nombre = "Escribí qué comés.";
    else if (valores.nombre.length > MAXIMO_NOMBRE) errores.nombre = `Usá hasta ${MAXIMO_NOMBRE} letras.`;
    // "1.200" es mil doscientos
    const texto = calorias.trim().replace(/^(\d)\.(\d{3})$/, "$1$2");
    if (texto !== "") {
        if (/^\d+$/.test(texto) && Number(texto) <= MAXIMO_CALORIAS) valores.calorias = Number(texto);
        else errores.calorias = "Tiene que ser un número entero de 0 a 3.000.";
    }
    return { valores, errores };
}
