// Cambia las cantidades de un ingrediente para otras porciones: "2 tazas (300 g) de harina" a la mitad
// es "1 taza (150 g) de harina". El ingrediente es un texto, no datos: se busca el número del principio
// y los que van unidos ("más 2 cucharadas"). Si no se encuentra ninguno ("sal a gusto"), queda igual.
import { leerNumero, NUMERO } from "./textoReceta.js";

/*-------- Leer --------*/

const VALOR = `(?:\\d+\\s+y\\s+(?:\\d+/\\d+|[¼½¾⅓⅔⅛])|${NUMERO})`;
// "2", "2 a 3" o "2-3", y no "2 cm" ni "2 %", que no son cuánto poner
const CANTIDAD = new RegExp(`^(${VALOR})(?:(\\s+(?:a|o|to|or)\\s+|\\s*[-–]\\s*)(${VALOR}))?(?!\\d|\\s*(?:%|°|º|cm(?!\\p{L})|mm(?!\\p{L})|min))`, "iu");

const PARTE = "(?:jugo|zumo|ralladura|cáscara|piel|pulpa)";
const ANTES = new RegExp(`^(?:de|aprox\\.|aproximadamente|alrededor de|cerca de|unos|unas|casi|about|approximately|(?:el\\s+|la\\s+)?${PARTE}(?:\\s+y\\s+(?:el\\s+|la\\s+)?${PARTE})?\\s+de)\\s+`, "iu");

const LETRAS = { un: 1, una: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12 };
// "un poco" y "un par de pizcas" no son números
const EN_LETRAS = new RegExp(`^(${Object.keys(LETRAS).sort((a, b) => b.length - a.length).join("|")})\\s+(?!(?:poco|poca|poquito|par|pizca|puñado|chorr|toque|hilo|gota))(?=\\p{L})`, "iu");
const Y_MEDIA = /^(\d+)\s+(\p{L}+)\s+y\s+medi[oa](?!\p{L})/u;

// Otra cantidad en el mismo renglón: "1 taza más 2 cucharadas", "1 cebolla o 2 chicas"
const UNION = /(^|[\p{L}),])(?:,?\s+(?:más|y|o|plus|and|or|disuelt[oa]s?\s+en)\s+|\s*[/+]\s*)(?=[\d¼½¾⅓⅔⅛])/giu;

const TIPOS = Object.entries({
    chica: "g|gr|gramos?|ml|cc",
    grande: "kg|kilos?|l|litros?",
    taza: "tazas?|cups?",
    cucharada: "cucharadas?|cdas?|tablespoons?|tbsps?",
    cucharadita: "cucharaditas?|cd?i?tas?|teaspoons?|tsps?",
    envase: "latas?|paquetes?|bolsas?|sobres?|frascos?|botellas?|cajas?|atados?|manojos?|bandejas?|barras?|cubos?|cubitos?|vasos?|potes?|tarros?|cans?",
    pizca: "pizcas?|puñados?|chorritos?|chorros?|pinch(?:es)?",
    ninguna: "de|para|en|más|por|of|for",
}).map(([tipo, palabras]) => [tipo, new RegExp(`^(?:${palabras})$`, "iu")]);
const MEDIDAS = ["chica", "grande", "taza", "cucharada", "cucharadita"];

const tipoDe = (palabra) => TIPOS.find(([, expresion]) => expresion.test(palabra))?.[0] ?? "cuenta";

/*-------- Escribir --------*/

const FRACCIONES = [[0, ""], [1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"], [1, ""]];

// A la fracción más cercana; desde 10, al entero. Lo que se cuenta, a la mitad más cercana y desde 5 al
// entero: "2¼ dientes de ajo" no le sirve a nadie
function enFraccion(valor, seCuenta) {
    if (seCuenta && valor >= 5) return Math.round(valor);
    if (seCuenta && valor >= 1) return Math.round(valor * 2) / 2;
    if (valor >= 10) return Math.round(valor);
    if (valor < 0.1875) return 0.125;
    const entero = Math.floor(valor);
    const resto = valor - entero;
    return entero + FRACCIONES.reduce((mejor, [parte]) => Math.abs(parte - resto) < Math.abs(mejor - resto) ? parte : mejor, 0);
}

function escribirFraccion(valor) {
    if (valor === 0.125) return "⅛";
    const entero = Math.floor(valor + 1e-9);
    const [, simbolo] = FRACCIONES.find(([parte]) => Math.abs(parte - (valor - entero)) < 1e-6);
    return `${entero || ""}${simbolo}`;
}

const escribirDecimal = (valor) => valor.toLocaleString("es-AR", { maximumFractionDigits: 1, useGrouping: false });

function enRedondo(valor) {
    const paso = valor < 10 ? 0.5 : valor < 20 ? 1 : valor < 250 ? 5 : 10;
    return Math.max(paso, Math.round(valor / paso) * paso);
}

// Muy poco de una medida se dice con la que sigue: 1/16 de taza es 1 cucharada
const MAS_CHICA = {
    taza: { desde: 0.2, partes: 16, palabra: "cucharada", tipo: "cucharada" },
    cucharada: { desde: 0.4, partes: 3, palabra: "cucharadita", tipo: "cucharadita" },
    cucharadita: { desde: 0.1, partes: 0, palabra: "pizca", tipo: "pizca" },
};

// Una pizca de algo líquido son unas gotas
const LIQUIDO = /^\s+de\s+(?:aceite|agua|caldo|crema|esencia|extracto|jarabe|jugo|leche|miel|salsa|vinagre|vino)(?!\p{L})/iu;

// [números, palabra en singular si cambió la medida]
function expresar(valores, tipo, palabra, convertir) {
    const mayor = Math.max(...valores);
    const esLiquido = /^(?:ml|cc|l|litros?)$/i.test(palabra);
    if (tipo === "chica" && mayor >= 1000) return [valores.map(valor => Math.round(valor / 100) / 10), escribirDecimal, esLiquido ? "litro" : "kg"];
    if (tipo === "chica") return [valores.map(enRedondo), escribirDecimal];
    if (tipo === "grande" && mayor < 1) return [valores.map(valor => enRedondo(valor * 1000)), escribirDecimal, esLiquido ? "ml" : "g"];
    if (tipo === "grande") return [valores.map(valor => Math.round(valor * 10) / 10), escribirDecimal];
    if (tipo === "pizca") return [valores.map(valor => Math.max(1, Math.round(valor))), escribirDecimal];

    const menor = convertir && MAS_CHICA[tipo];
    if (menor && mayor < menor.desde) {
        const [numeros, escribir, otra] = expresar(valores.map(valor => valor * menor.partes), menor.tipo, menor.palabra, true);
        return [numeros, escribir, otra ?? menor.palabra];
    }
    return [valores.map(valor => enFraccion(valor, tipo === "cuenta" || tipo === "envase")), escribirFraccion];
}

/*-------- Singular y plural --------*/

const SIN_CAMBIO = /^(?:g|gr|ml|cc|kg|l|gran|buen)$/i;

function enPlural(palabra) {
    if (SIN_CAMBIO.test(palabra) || /s$/.test(palabra)) return palabra;
    if (/í$/.test(palabra)) return `${palabra}es`;
    if (/z$/.test(palabra)) return palabra.replace(/z$/, "ces");
    if (/[áéíóú]n$/.test(palabra)) return palabra.replace(/([áéíóú])n$/, (_, letra) => `${"aeiou"["áéíóú".indexOf(letra)]}nes`);
    return /[lnrdj]$/.test(palabra) ? `${palabra}es` : `${palabra}s`;
}

function enSingular(palabra) {
    if (SIN_CAMBIO.test(palabra) || /^chiles$/i.test(palabra)) return palabra.replace(/^(chile)s$/i, "$1");
    if (/íes$/.test(palabra)) return palabra.slice(0, -2);
    if (/ces$/.test(palabra)) return palabra.replace(/ces$/, "z");
    if (/ones$/.test(palabra)) return palabra.replace(/ones$/, "ón");
    if (/ines$/.test(palabra)) return palabra.replace(/ines$/, "ín");
    if (/(?:[aeu]des|ores|anes|[aeiou]les)$/.test(palabra)) return palabra.slice(0, -2);
    return palabra.replace(/s$/, "");
}

const ADJETIVO = /^(?:(?:\p{L}+[aiu]d|fresc|madur|roj|negr|blanc|pequeñ|enter|fin|grues|chic|median|amarill|morad|sec|crud|larg|colmad|soper|dur|tiern|frit)[oa]|grande|verde|dulce|picante)s?$/iu;
const CORTA = /^(?:con|sin|en|para|a|al|como|por|del|que|tipo)$/i;
const esFemenina = (palabra) => /(?:as?|ad|ades|ión|iones)$/.test(palabra) && !/ananás?$/.test(palabra) || /^(?:nue(?:z|ces)|flor(?:es)?|coliflor(?:es)?)$/.test(palabra);

// Los adjetivos de lo que se cuenta: "2 pechugas de pollo deshuesadas, cortadas en cubos" → "1 pechuga de
// pollo deshuesada, cortada en cubos". Cada parte entre comas se mira hasta un "con", "en" o "sin".
// `soloPegados`: los de una taza o una lata son los que van al lado ("cucharadas colmadas"); los demás son
// de lo que hay adentro
function concordar(texto, palabra, plural, soloPegados) {
    const femenina = esFemenina(palabra.toLowerCase());
    const cambiar = plural ? enPlural : enSingular;
    const partes = texto.split(/(,|\([^()]*\))/);
    if (soloPegados) partes.splice(1, partes.length, partes.slice(1).join(""));
    return partes.map((parte, i) => {
        if (/^[,(]/.test(parte) || (soloPegados && i > 0)) return parte;
        let sigue = true;
        let despuesDeDe = false;
        return parte.replace(/\p{L}+/gu, (otra) => {
            if (!sigue) return otra;
            const esAdjetivo = ADJETIVO.test(otra) && (!/[oa]s?$/i.test(otra) || /as?$/i.test(otra) === femenina);
            // "2 mezclas de verduras picadas": lo picado son las verduras
            if (CORTA.test(otra) || (soloPegados && !esAdjetivo) || (despuesDeDe && /s$/.test(otra) && esFemenina(otra) === femenina)) sigue = false;
            despuesDeDe = /^de$/i.test(otra);
            return sigue && esAdjetivo && /s$/.test(otra) !== plural ? cambiar(otra) : otra;
        });
    }).join("");
}

/*-------- Cambiar --------*/

// Lo que va entre paréntesis cambia si es la misma cantidad en otra medida, y no si es el tamaño del envase
function cambiarParentesis(texto, tipo, opciones) {
    return texto.replace(/\(([^()]*)\)/g, (entero, adentro) => {
        const [antes = ""] = adentro.match(ANTES) ?? [];
        const [, medida, final] = adentro.slice(antes.length).replace(CANTIDAD, "").match(/^\s*(\p{L}+)\.?(.*)$/u) ?? [];
        const esMedida = medida && MEDIDAS.includes(tipoDe(medida)) && /^\s*(?:en total|total)?\s*$/i.test(final);
        if (!esMedida || !(MEDIDAS.includes(tipo) || /total/i.test(final))) return entero;
        const cambiado = cambiarCantidad(adentro.slice(antes.length), opciones);
        return cambiado == null ? entero : `(${antes}${cambiado.texto})`;
    });
}

// Otra cantidad más adelante en el renglón, que no esté entre paréntesis: [dónde empieza, el texto cambiado
// desde ahí], o null
function buscarOtra(texto, opciones) {
    const aLaVista = texto.replace(/\([^()]*\)/g, entero => `(${" ".repeat(entero.length - 2)})`);
    for (const encontrada of aLaVista.matchAll(UNION)) {
        const fin = encontrada.index + encontrada[0].length;
        const cambiada = cambiarCantidad(texto.slice(fin), opciones);
        const corte = encontrada.index + encontrada[1].length;
        if (cambiada != null) return [corte, texto.slice(corte, fin) + cambiada.texto];
    }
    return null;
}

// Desde el número hasta el final del texto. null si no empieza con una cantidad
function cambiarCantidad(texto, opciones) {
    const [leido, desde, union, hasta] = texto.match(CANTIDAD) ?? [];
    if (leido == null) return null;
    const originales = [desde, hasta].filter(Boolean).map(numero => leerNumero(numero.replace(/\s+y\s+/, " ")));
    if (originales.some(valor => !(valor > 0))) return null;

    let resto = texto.slice(leido.length);
    // "1/4 de taza" pasa a "½ taza"
    if (opciones.concordar && Math.max(...originales) < 1) resto = resto.replace(/^\s+de\s+/i, " ");
    // "1 (400 g) lata"
    const [separacion, palabra = ""] = resto.match(/^\s*(?:\([^()]*\)\s*)?(\p{L}*)/u);
    resto = resto.slice(separacion.length);
    const tipo = tipoDe(palabra);

    const [valores, escribir, otraMedida] = expresar(originales.map(valor => valor * opciones.factor), tipo, palabra, opciones.concordar);
    const numeros = [...new Set(valores.map(escribir))];
    const plural = Math.max(...valores) > 1;

    const [corte, siguiente] = buscarOtra(resto, opciones) ?? [resto.length, ""];
    resto = resto.slice(0, corte);

    let nueva = palabra;
    if (opciones.concordar && tipo !== "ninguna") {
        const eraPlural = Math.max(...originales) > 1;
        if (otraMedida) nueva = plural ? enPlural(otraMedida) : otraMedida;
        else if (plural !== eraPlural) nueva = plural ? enPlural(palabra) : enSingular(palabra);
        if (plural !== eraPlural) resto = concordar(resto, palabra, plural, tipo !== "cuenta");
    } else if (otraMedida) {
        nueva = otraMedida;
    }
    resto = cambiarParentesis(resto, tipo, opciones);
    if (otraMedida === "pizca" && LIQUIDO.test(resto)) return { texto: `unas gotas${resto}${siguiente}`, esUnaSola: true };

    return {
        texto: numeros.join(union) + separacion.slice(0, separacion.length - palabra.length) + nueva + resto + siguiente,
        esUnaSola: numeros.length === 1,
    };
}

// `concordar`: false si el texto quedó en inglés. Ahí solo cambian los números
export function escalarIngrediente(texto, factor, { concordar: enEspanol = true } = {}) {
    if (!texto || factor === 1) return texto;
    const [antes = ""] = texto.match(ANTES) ?? [];
    const resto = texto.slice(antes.length)
        .replace(EN_LETRAS, (_, numero) => `${LETRAS[numero.toLowerCase()] === 0.5 ? "½" : LETRAS[numero.toLowerCase()]} `)
        .replace(Y_MEDIA, (_, entero, palabra) => `${entero}½ ${enPlural(palabra)}`);
    const opciones = { factor, concordar: enEspanol };
    const cambiado = cambiarCantidad(resto, opciones);
    if (cambiado == null) {
        // "Sal y 1 cucharada de pimienta"
        const [corte, siguiente] = buscarOtra(texto, opciones) ?? [texto.length, ""];
        return texto.slice(0, corte) + siguiente;
    }
    // "De 5 a 6" que queda en un solo número pierde el "De"
    return (cambiado.esUnaSola && /^de\s+$/i.test(antes) ? "" : antes) + cambiado.texto;
}
