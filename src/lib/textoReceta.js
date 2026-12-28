// Las recetas llegan traducidas a un español neutro y con medidas de Estados Unidos. Acá se pasan
// a gramos, centímetros y grados centígrados, a las palabras que se usan en Argentina y al "vos".
// Se puede aplicar dos veces al mismo texto sin que cambie de nuevo.
// Sin (?<=…) en las expresiones: en iPhones con un iOS viejo, la app no abriría

/*-------- Medidas --------*/

const FRACCIONES = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
export const NUMERO = "(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+\\s?[¼½¾⅓⅔⅛]|\\d+(?:[.,]\\d+)?|[¼½¾⅓⅔⅛])";
const CANTIDAD = `(${NUMERO})(?:(\\s*(?:a|o|-|–)\\s*)(${NUMERO}))?`;

// "2 1/2", "2½", "1,5" o "3/4" → número
export function leerNumero(texto) {
    const separado = texto.replace(/[¼½¾⅓⅔⅛]/, simbolo => ` ${FRACCIONES[simbolo]}`);
    return separado.trim().split(/\s+/).reduce((suma, parte) => {
        const [arriba, abajo] = parte.replace(",", ".").split("/").map(Number);
        return suma + (abajo ? arriba / abajo : arriba);
    }, 0);
}

const redondear = (valor, paso) => Math.max(paso, Math.round(valor / paso) * paso);
const escribir = (valor) => valor.toLocaleString("es-AR", { maximumFractionDigits: 1, useGrouping: false });

// La unidad la decide el valor más grande: "2 a 3 libras" va entero en kilos
function enUnidad(chica, grande) {
    return (valores) => {
        const enGrande = Math.max(...valores) >= 1000;
        return [
            valores.map(valor => enGrande ? redondear(valor / 1000, 0.1) : redondear(valor, valor < 100 ? 5 : 10)),
            enGrande ? grande : chica,
        ];
    };
}

const MEDIDAS = [
    { unidad: "onzas?\\s+l[ií]quidas?", factor: 30, convertir: enUnidad("ml", "litros") },
    { unidad: "(?:onzas?|oz)", factor: 28.35, convertir: enUnidad("g", "kg") },
    { unidad: "(?:libras?|lbs?)", factor: 453.6, convertir: enUnidad("g", "kg") },
    { unidad: "pulgadas?", factor: 2.54, convertir: valores => [valores.map(valor => redondear(valor, 0.5)), "cm"] },
].map(({ unidad, ...medida }) => ({
    ...medida,
    // Con la equivalencia al lado ("16 onzas (450 g)") se deja la que ya venía
    expresion: new RegExp(`${CANTIDAD}\\s*-?\\s*${unidad}(?![\\p{L}])\\.?(?:\\s*\\((\\d[\\d.,]*\\s*(?:g|gramos|kg|ml|cm))\\))?`, "giu"),
}));

const FAHRENHEIT = new RegExp(`(\\d{3})(?:(\\s*(?:a|-|–)\\s*)(\\d{3}))?\\s*(?:°\\s*F|º\\s*F|grados\\s+(?:F|Fahrenheit))(?![\\p{L}])(?:\\s*\\((\\d{2,3}\\s*[°º]\\s*C)\\))?`, "giu");
const CENTIGRADOS_Y_FAHRENHEIT = /(\d{2,3}\s*[°º]\s*C)\s*\(\d{3}\s*[°º]\s*F\)/giu;

function pasarMedidas(texto) {
    let resultado = texto;
    // 1" son pulgadas, salvo que la comilla cierre una cita
    if ((texto.match(/"/g) ?? []).length === 1) resultado = resultado.replace(/(\d)\s?"/, "$1 pulgadas");
    resultado = resultado.replace(/(\d)\s?[″”](?=[\s,.;)]|$)/g, "$1 pulgadas");

    for (const { expresion, factor, convertir } of MEDIDAS) {
        resultado = resultado.replace(expresion, (_, desde, union, hasta, equivalencia) => {
            if (equivalencia) return equivalencia;
            const [valores, unidad] = convertir([desde, hasta].filter(Boolean).map(numero => leerNumero(numero) * factor));
            return `${valores.map(escribir).join(union)} ${unidad}`;
        });
    }
    return resultado
        .replace(CENTIGRADOS_Y_FAHRENHEIT, "$1")
        .replace(FAHRENHEIT, (_, desde, union, hasta, equivalencia) =>
            equivalencia ?? `${[desde, hasta].filter(Boolean).map(grados => redondear((grados - 32) / 1.8, 10)).join(union)} °C`);
}

/*-------- Palabras --------*/

// [de otro lado, de acá, cambio de género]. "aO": de femenino a masculino; "aA": al revés.
// Con el género cambian también el artículo de antes y el adjetivo de después
const PALABRAS = [
    ["mantequilla", "manteca"],
    ["calabacín", "zucchini"], ["calabacines", "zucchinis"],
    ["pimiento", "morrón"], ["pimientos", "morrones"],
    ["piña", "ananá", "aO"], ["piñas", "ananás", "aO"],
    ["soya", "soja"],
    ["cebollín", "cebolla de verdeo", "aA"], ["cebollines", "cebollas de verdeo", "aA"],
    ["cebolleta", "cebolla de verdeo"], ["cebolletas", "cebollas de verdeo"],
    ["cebolla de primavera", "cebolla de verdeo"], ["cebollas de primavera", "cebollas de verdeo"],
    ["granos de maíz", "granos de choclo"], ["mazorca de maíz", "choclo", "aO"], ["mazorcas de maíz", "choclos", "aO"],
    ["elote", "choclo"], ["elotes", "choclos"],
    ["frijol", "poroto"], ["frijoles", "porotos"],
    ["judías verdes", "chauchas"], ["ejotes", "chauchas", "aA"],
    ["guisantes", "arvejas", "aA"], ["chícharos", "arvejas", "aA"],
    ["aguacate", "palta", "aA"], ["aguacates", "paltas", "aA"],
    ["fresa", "frutilla"], ["fresas", "frutillas"],
    ["melocotón", "durazno"], ["melocotones", "duraznos"],
    ["albaricoque", "damasco"], ["albaricoques", "damascos"],
    ["patata", "papa"], ["patatas", "papas"],
    ["camote", "batata", "aA"], ["camotes", "batatas", "aA"],
    ["calabaza", "zapallo", "aO"], ["calabazas", "zapallos", "aO"],
    ["alcachofa", "alcaucil", "aO"], ["alcachofas", "alcauciles", "aO"],
    ["gambas", "camarones", "aO"],
    ["tocino", "panceta", "aA"],
    ["cacahuates", "maníes"], ["cacahuetes", "maníes"], ["mantequilla de cacahuate", "manteca de maní"], ["mantequilla de cacahuete", "manteca de maní"],
    ["carne de res", "carne de vaca"],
    ["carne molida", "carne picada"], ["cerdo molida", "cerdo picada"], ["pollo molida", "pollo picada"], ["res molida", "vaca picada"],
    ["cebolla roja", "cebolla morada"], ["cebollas rojas", "cebollas moradas"],
    ["azúcar morena", "azúcar negra"], ["azúcar moreno", "azúcar negra"],
    ["azúcar glas", "azúcar impalpable"], ["azúcar glass", "azúcar impalpable"],
    ["harina para todo uso", "harina común"],
    ["pan molido", "pan rallado"],
    ["salsa Worcestershire", "salsa inglesa"],
    ["vinagre balsámico", "aceto balsámico"],
    ["hojuelas de chile rojo", "ají molido"], ["hojuelas de chile", "ají molido"],
    ["nata para montar", "crema de leche"],
    ["tazón", "bowl"], ["tazones", "bowls"],
    ["platillo", "plato"], ["platillos", "platos"],
    ["refrigerador", "heladera", "aA"], ["nevera", "heladera"],
];

const ARTICULOS = {
    aO: { "de la": "del", "a la": "al", la: "el", las: "los", una: "un", unas: "unos" },
    aA: { del: "de la", al: "a la", el: "la", los: "las", un: "una", unos: "unas" },
};
const ADJETIVO = "(?:(?:finamente|bien|recién)\\s+)?(?:\\p{L}+[aiu]d|fresc|madur|roj|negr|blanc|pequeñ|enter|fin)[oa]s?";
const DE_ACA = new Map(PALABRAS.map(([origen, destino, genero]) => [origen.toLowerCase(), { destino, genero }]));
// Las frases largas primero: "mantequilla de cacahuate" antes que "mantequilla"
const FRASES = [...DE_ACA.keys()].sort((a, b) => b.length - a.length).join("|");
const PALABRA = new RegExp(`(^|[^\\p{L}])((?:de la|a la|del|al|el|la|los|las|un|una|unos|unas)\\s+)?(${FRASES})(?![\\p{L}])(,?\\s+${ADJETIVO}(?![\\p{L}]))?`, "giu");

const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const comoEstaba = (original, nuevo) => /^\p{Lu}/u.test(original) ? conMayuscula(nuevo) : nuevo;

function pasarPalabras(texto) {
    // Al final: "cebollines picados (cebollas de primavera)" quedaría repetido
    return texto.replace(PALABRA, (_, antes, articulo = "", frase, adjetivo = "") => {
        const { destino, genero } = DE_ACA.get(frase.toLowerCase());
        const articuloNuevo = genero && articulo ? `${ARTICULOS[genero][articulo.trim().toLowerCase()] ?? articulo.trim()} ` : articulo;
        const adjetivoNuevo = genero ? adjetivo.replace(/[oa](s?)$/, `${genero === "aO" ? "o" : "a"}$1`) : adjetivo;
        // Con artículo, la mayúscula va en el artículo
        return antes + (articulo
            ? comoEstaba(articulo, articuloNuevo) + comoEstaba(frase, destino)
            : comoEstaba(frase, destino)) + adjetivoNuevo;
    }).replace(/(cebollas? de verdeo[^()]*?)\s*\(cebollas? de verdeo\)/giu, "$1");
}

/*-------- Vos --------*/

// Infinitivo, y la forma de "tú" cuando no es la misma sin la "r" ("calentar" → "calienta")
const VERBOS = `agregar añadir:añade apagar aplastar apretar:aprieta asar asegurar batir:bate bajar calentar:calienta
cocinar cocer:cuece colar:cuela colocar combinar congelar cortar cubrir:cubre dejar derretir:derrite descongelar desmenuzar
disolver:disuelve distribuir:distribuye doblar dorar echar empujar enfriar enharinar enjuagar enrollar escurrir:escurre
esparcir:esparce esperar espolvorear exprimir:exprime extender:extiende formar freír:fríe frotar girar guardar hervir:hierve
hacer:haz hornear humedecer:humedece incorporar juntar lavar leer licuar:licúa llenar llevar mantener:mantén marinar masajear mezclar mojar
pelar picar pellizcar pinchar poner:pon precalentar:precalienta preparar presionar probar:prueba procesar quitar rallar
rebozar reducir:reduce refrigerar rehogar rellenar remojar remover:remueve repartir:reparte repetir:repite reservar retirar
revolver:revuelve rociar:rocía saltear salpimentar:salpimienta sazonar secar sellar separar servir:sirve sofreír:sofríe subir:sube sustituir:sustituye
tapar tirar tostar:tuesta transferir:transfiere triturar unir:une untar usar utilizar verter:vierte volver:vuelve voltear`.split(/\s+/);

const sinTilde = (texto) => texto.replace(/[áéíóú]/g, letra => "aeiou"["áéíóú".indexOf(letra)]);
const CON_TILDE = { a: "á", e: "é", i: "í", í: "í" };

// "calienta" → { vos: "calentá", base: "calenta" }; la base es para "calentalo"
const IMPERATIVOS = new Map(VERBOS.map(verbo => {
    const [infinitivo, tu = infinitivo.slice(0, -1)] = verbo.split(":");
    const base = infinitivo.slice(0, -1);
    const vos = base.slice(0, -1) + CON_TILDE[base.at(-1)];
    return [sinTilde(tu), { tu, vos, base: sinTilde(base) }];
}));

const PRESENTES = new Map(Object.entries({
    puedes: "podés", quieres: "querés", tienes: "tenés", prefieres: "preferís", necesitas: "necesitás",
    deseas: "querés", debes: "debés", usas: "usás", utilizas: "usás", sabes: "sabés",
}));

const PRONOMBRES = /^(\p{L}+?)(los|las|les|lo|la|le|te)$/u;

// La misma palabra puede ser otra cosa ("la mezcla", "se sirve"): es una orden al empezar la frase,
// después de una coma, o después de "y" si sigue algo que se le hace a la comida
function esOrden(texto, posicion, largo) {
    const antes = texto.slice(0, posicion);
    const despues = texto.slice(posicion + largo);
    if (/^\s+de\s+(?!\d)/.test(despues)) return false;
    if (/(?:^|[.,;:!?)>»/]|\n)\s*$/.test(antes)) return true;
    return /(?:^|[\s,])(?:y|e|o|luego|después)\s+$/iu.test(antes)
        && /^(?:\s*(?:[.,;:!]|$)|\s+(?:y|el|la|los|las|un|una|por|a|al|durante|bien|hasta|con|en|otros?|otras?|todo|toda|más|poco|que|sal|de|\d+|\p{L}+(?:[aeií]r|mente))(?![\p{L}]))/u.test(despues);
}

function pasarAVos(texto) {
    return texto.replace(/\p{L}+/gu, (palabra, posicion) => {
        const minuscula = palabra.toLowerCase();
        const presente = PRESENTES.get(minuscula);
        if (presente) return comoEstaba(palabra, presente);

        const orden = IMPERATIVOS.get(sinTilde(minuscula));
        if (orden && orden.tu === minuscula) {
            return esOrden(texto, posicion, palabra.length) ? comoEstaba(palabra, orden.vos) : palabra;
        }
        // "córtalo" → "cortalo". Con tilde: sin ella ya está pasado
        const [, verbo, pronombre] = minuscula.match(PRONOMBRES) ?? [];
        const conPronombre = verbo && minuscula !== sinTilde(minuscula) && IMPERATIVOS.get(sinTilde(verbo));
        if (conPronombre) return comoEstaba(palabra, conPronombre.base + pronombre);
        // "ponlo" y "mantenlo" no llevan tilde
        if (verbo === "pon" || verbo === "manten") return comoEstaba(palabra, `${verbo}e${pronombre}`);
        return palabra;
    });
}

/*-------- Receta --------*/

// null si no se sabe: sin tiempo de preparación ni de cocción, Spoonacular pone 45
export function minutosDeReceta({ readyInMinutes, preparationMinutes, cookingMinutes }) {
    const esRelleno = readyInMinutes === 45 && !(preparationMinutes > 0) && !(cookingMinutes > 0);
    return readyInMinutes > 0 && !esRelleno ? readyInMinutes : null;
}

// "Mezclá los primeros 5 ingredientes": hay que poder contarlos
export function citaIngredientesPorNumero(receta) {
    const pasos = [receta?.instructions, ...(receta?.analyzedInstructions ?? []).flatMap(bloque => bloque.steps?.map(paso => paso.step))];
    return /(?:primer|últim)[oa]s\s+(?:\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+ingredientes|(?:primer|últim)[oa]s\s+ingredientes|first\s+\w+\s+ingredients/iu.test(pasos.filter(Boolean).join(" "));
}

export function adaptarTexto(texto) {
    // Los asteriscos llaman a una nota que no viene ("2 pechugas *")
    return texto ? pasarPalabras(pasarMedidas(texto.replace(/ *\*+(?=[ ,.;)]|$)|\*+ */g, ""))) : texto;
}

// A veces la cantidad se pierde y queda "de sal"
export function adaptarIngrediente(texto) {
    return adaptarTexto(texto)?.replace(/^de\s+(\p{L})/u, (_, letra) => letra.toUpperCase());
}

export function adaptarPaso(texto) {
    return texto ? pasarAVos(adaptarTexto(texto)) : texto;
}

// Las que quedaron en inglés no se tocan. `name` tampoco: es la clave de la lista de compras
export function adaptarReceta(receta) {
    if (receta?.idioma !== "es") return receta;
    return {
        ...receta,
        title: adaptarTexto(receta.title),
        ...(receta.extendedIngredients && {
            extendedIngredients: receta.extendedIngredients.map(ingrediente => ({
                ...ingrediente,
                original: adaptarIngrediente(ingrediente.original),
                nombreEs: adaptarTexto(ingrediente.nombreEs),
            })),
        }),
        ...(receta.analyzedInstructions && {
            analyzedInstructions: receta.analyzedInstructions.map(bloque => ({
                ...bloque,
                name: adaptarTexto(bloque.name),
                steps: bloque.steps?.map(paso => ({ ...paso, step: adaptarPaso(paso.step) })),
            })),
        }),
        ...(receta.instructions && { instructions: adaptarPaso(receta.instructions) }),
    };
}
