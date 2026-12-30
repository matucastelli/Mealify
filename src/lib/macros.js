// Cálculos del objetivo diario (funciones puras, sin React ni storage).
// El objetivo es una estimación: Mifflin-St Jeor × actividad × meta.
import { FRANJAS } from "./constantes.js";
import { esSimple, nombreSimple } from "./simples.js";

export const ACTIVIDADES = [
    { valor: "sedentaria", nombre: "Sedentaria", descripcion: "Poco o nada de ejercicio", factor: 1.2 },
    { valor: "ligera", nombre: "Ligera", descripcion: "Ejercicio 1 a 3 días por semana", factor: 1.375 },
    { valor: "moderada", nombre: "Moderada", descripcion: "Ejercicio 3 a 5 días por semana", factor: 1.55 },
    { valor: "intensa", nombre: "Intensa", descripcion: "Ejercicio 6 o 7 días por semana", factor: 1.725 },
    { valor: "muy-intensa", nombre: "Muy intensa", descripcion: "Entrenamiento fuerte a diario o trabajo físico", factor: 1.9 },
];

export const METAS = [
    { valor: "bajar", nombre: "Bajar", factor: 0.8 },
    { valor: "mantener", nombre: "Mantener", factor: 1 },
    { valor: "subir", nombre: "Subir", factor: 1.1 },
];

// Desde esta edad se ofrece "Bajar": comer de menos mientras se crece no es para calcularlo acá
const EDAD_PARA_BAJAR = 18;

export const SEXOS = [
    { valor: "hombre", nombre: "Hombre" },
    { valor: "mujer", nombre: "Mujer" },
];

// El objetivo nunca baja de esto, aunque la cuenta dé menos
const MINIMO_KCAL = { hombre: 1500, mujer: 1200 };

export const REPARTO_RECOMENDADO = { proteinaPorKg: 1.8, grasasPct: 25 };

// Rangos válidos del formulario; `decimales` es cuántos acepta cada campo
export const RANGOS = {
    edad: { min: 15, max: 100, decimales: 0, unidad: "años", escrita: /\s*años?$/i, ejemplo: "30" },
    altura: { min: 120, max: 230, decimales: 0, unidad: "cm", escrita: /\s*(?:cms?|m|mts?|metros?)\.?$/i, ejemplo: "165" },
    peso: { min: 30, max: 300, decimales: 1, unidad: "kg", escrita: /\s*(?:kgs?|kilos?)\.?$/i, ejemplo: "70,5" },
    proteinaPorKg: { min: 0.8, max: 3, decimales: 1, unidad: "g por kg" },
    grasasPct: { min: 15, max: 45, decimales: 0, unidad: "%" },
};

const KCAL_POR_GRAMO = { proteinas: 4, grasas: 9, carbohidratos: 4 };

function redondearADecena(valor) {
    return Math.round(valor / 10) * 10;
}

// Calorías para mantener el peso: Mifflin-St Jeor × factor de actividad
export function caloriasMantenimiento({ sexo, edad, altura, peso, actividad }) {
    const basal = 10 * peso + 6.25 * altura - 5 * edad + (sexo === "hombre" ? 5 : -161);
    return basal * ACTIVIDADES.find(a => a.valor === actividad).factor;
}

// `edad` puede ser el texto del formulario: vacía o a medio escribir ("1") no cuenta como menor
export function esMenor(edad) {
    return validarPerfil({ edad }).valores.edad < EDAD_PARA_BAJAR;
}

export function metasPara(edad) {
    return esMenor(edad) ? METAS.filter(meta => meta.valor !== "bajar") : METAS;
}

// La meta que se usa: "Bajar" en un menor (de antes, o porque cambió la edad) cuenta como "Mantener"
export function metaPara({ edad, meta }) {
    return meta === "bajar" && esMenor(edad) ? "mantener" : meta;
}

// Objetivo diario completo a partir del perfil guardado
export function calcularObjetivo(perfil) {
    const mantenimiento = redondearADecena(caloriasMantenimiento(perfil));
    const meta = METAS.find(m => m.valor === metaPara(perfil));
    const calculadas = redondearADecena(caloriasMantenimiento(perfil) * meta.factor);
    const minimo = MINIMO_KCAL[perfil.sexo];
    const calorias = Math.max(calculadas, minimo);

    const reparto = perfil.reparto ?? REPARTO_RECOMENDADO;
    const proteinas = Math.round(reparto.proteinaPorKg * perfil.peso);
    const kcalGrasas = calorias * reparto.grasasPct / 100;
    const grasas = Math.round(kcalGrasas / KCAL_POR_GRAMO.grasas);
    const kcalCarbohidratos = calorias - proteinas * KCAL_POR_GRAMO.proteinas - kcalGrasas;
    const carbohidratos = Math.max(0, Math.round(kcalCarbohidratos / KCAL_POR_GRAMO.carbohidratos));

    return {
        calorias,
        mantenimiento,
        factorMeta: meta.factor,
        minimoAplicado: calculadas < minimo,
        reparto,
        esRecomendado: perfil.reparto == null,
        proteinas,
        grasas,
        carbohidratos,
    };
}

// Las tres filas de macros con las kcal que aporta cada una (para las barras)
export function filasMacros({ proteinas, grasas, carbohidratos }) {
    return [
        { clave: "proteinas", nombre: "Proteínas", gramos: proteinas, kcal: proteinas * KCAL_POR_GRAMO.proteinas },
        { clave: "grasas", nombre: "Grasas", gramos: grasas, kcal: grasas * KCAL_POR_GRAMO.grasas },
        { clave: "carbohidratos", nombre: "Carbohidratos", gramos: carbohidratos, kcal: carbohidratos * KCAL_POR_GRAMO.carbohidratos },
    ];
}

// Margen de ±10 % sobre el objetivo de kcal. Un día sin recetas no se marca (null). Si falta
// planificar comidas (o datos), no se sabe si va a ser poco: es "incompleto", no "de-menos"
export function estadoDelDia(consumidas, objetivo, cantidadRecetas, completo = true) {
    if (cantidadRecetas === 0) return null;
    const diferencia = consumidas - objetivo;
    if (diferencia > objetivo * 0.1) return { estado: "de-mas", diferencia };
    if (diferencia < -objetivo * 0.1) return { estado: completo ? "de-menos" : "incompleto", diferencia: -diferencia };
    return { estado: "en-objetivo", diferencia: Math.abs(diferencia) };
}

const MACROS = ["calorias", "proteinas", "grasas", "carbohidratos"];

// Suma los macros de un día (todas las franjas), con las porciones de cada comida. `recetas` es el Map de useRecetasDetalle:
// las que todavía cargan no cuentan, y las que no tienen macros (o fallaron) van a `sinDatos`.
// Lo simple trae sus valores: sin calorías va a `sinDatos` (y a `simplesSinDatos`), y con calorías pero
// sin macros, su nombre va a `sinMacros`. `vacias` son las comidas sin nada, menos las opcionales; está
// `completo` si no hay ninguna y se sumaron todas
export function macrosDelDia(dia, recetas) {
    const total = { calorias: 0, proteinas: 0, grasas: 0, carbohidratos: 0, conDatos: 0, sinDatos: 0, simplesSinDatos: 0, sinMacros: [] };
    const items = Object.values(dia).flat();
    items.forEach(item => {
        const simple = esSimple(item.id);
        if (!simple && !recetas.has(item.id)) return;
        const macros = simple ? item.simple : recetas.get(item.id)?.macros;
        if (macros?.calorias == null) {
            total.sinDatos++;
            if (simple) total.simplesSinDatos++;
            return;
        }
        total.conDatos++;
        MACROS.forEach(macro => total[macro] += (macros[macro] ?? 0) * item.porciones);
        if (macros.proteinas == null) total.sinMacros.push(nombreSimple(item));
    });
    // Recién al final, para no juntar redondeos. Los decimales de lo simple dejan restos como 31,299999999999997
    MACROS.forEach(macro => total[macro] = Math.round(total[macro] * 10) / 10);
    total.calorias = Math.round(total.calorias);
    total.vacias = FRANJAS.filter(franja => !franja.opcional && dia[franja.valor].length === 0).map(franja => franja.valor);
    total.completo = total.vacias.length === 0 && total.conDatos === items.length;
    return total;
}

// Promedio por día de la semana, solo sobre los días con recetas con datos
// (si no, una semana a medio armar daría un promedio engañosamente bajo). null si no hay ninguno.
// `aMedioArmar` son los que tienen comidas sin planificar
export function promedioSemanal(totalesPorDia) {
    const dias = totalesPorDia.filter(total => total.conDatos > 0);
    if (dias.length === 0) return null;
    const promedio = {
        dias: dias.length,
        aMedioArmar: dias.filter(total => total.vacias.length > 0).length,
        completo: dias.every(total => total.completo),
    };
    MACROS.forEach(macro => {
        promedio[macro] = Math.round(dias.reduce((suma, total) => suma + total[macro], 0) / dias.length);
    });
    return promedio;
}

// Valida los campos que vengan en `datos` (texto o número) y devuelve
// { valores, errores }: valores ya convertidos a número y errores por campo
export function validarPerfil(datos) {
    const valores = {};
    const errores = {};

    for (const campo of ["sexo", "actividad", "meta"]) {
        if (!(campo in datos)) continue;
        if (!datos[campo]) errores[campo] = "Elegí una opción.";
        else valores[campo] = datos[campo];
    }

    for (const [campo, rango] of Object.entries(RANGOS)) {
        if (!(campo in datos)) continue;
        // Se puede escribir con la unidad: "67 kg"
        const texto = String(datos[campo]).trim().replace(rango.escrita ?? "", "").replace(",", ".");
        let numero = Number(texto);
        // "1,65": la altura en metros
        if (campo === "altura" && numero < 3) numero *= 100;
        if (String(datos[campo]).trim() === "") {
            errores[campo] = "Completá este dato.";
        } else if (texto === "" || Number.isNaN(numero)) {
            errores[campo] = `Escribí solo el número${rango.ejemplo ? `, por ejemplo ${rango.ejemplo}` : ""}.`;
        } else if (campo === "edad" && !Number.isInteger(numero)) {
            errores[campo] = "Escribí la edad sin decimales, por ejemplo 30.";
        } else if (numero < rango.min || numero > rango.max) {
            errores[campo] = `Tiene que estar entre ${formatearNumero(rango.min)} y ${formatearNumero(rango.max)} ${rango.unidad}.`;
        } else {
            const factor = 10 ** rango.decimales;
            valores[campo] = Math.round(numero * factor) / factor;
        }
    }

    if ("meta" in valores && "edad" in valores) valores.meta = metaPara(valores);

    return { valores, errores };
}

// Texto para el formulario a partir del perfil guardado (o vacío si no hay)
export function valoresIniciales(perfil) {
    return {
        sexo: perfil?.sexo ?? "",
        edad: perfil?.edad != null ? String(perfil.edad) : "",
        altura: perfil?.altura != null ? String(perfil.altura) : "",
        peso: perfil?.peso != null ? String(perfil.peso).replace(".", ",") : "",
        actividad: perfil?.actividad ?? "",
        meta: perfil?.meta ?? "",
    };
}

// El perfil cambió desde afuera (un peso nuevo, los datos de la cuenta) con el formulario abierto:
// lo que se estaba editando queda. Si no había perfil o ya no hay, se empieza de nuevo, así no
// queda nada de otra cuenta
export function actualizarSinTocar(valores, anterior, nuevo) {
    const nuevos = valoresIniciales(nuevo);
    if (anterior == null || nuevo == null) return nuevos;
    const guardados = valoresIniciales(anterior);
    return Object.fromEntries(Object.keys(nuevos).map(campo =>
        [campo, valores[campo] === guardados[campo] ? nuevos[campo] : valores[campo]]
    ));
}

// Sin perfil se puede haber cargado un peso: el formulario lo trae puesto, salvo que ya se haya escrito otro
export function conPesoNuevo(valores, anterior, nuevo) {
    const texto = peso => valoresIniciales({ peso }).peso;
    return valores.peso === texto(anterior) ? { ...valores, peso: texto(nuevo) } : valores;
}

// "1,8", "2.190": números con el formato de Argentina
export function formatearNumero(numero) {
    return numero.toLocaleString("es-AR");
}

export function nombreDe(lista, valor) {
    return lista.find(item => item.valor === valor)?.nombre ?? "";
}
