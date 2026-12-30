// Las semanas del plan contra el calendario (funciones puras). Una semana se nombra con la fecha de
// su lunes, "AAAA-MM-DD". Siempre en la hora local: con toISOString, a la noche ya sería otro día
import { DIAS, FRANJAS, describirFranja } from "./constantes.js";
import { esSimple } from "./simples.js";

// Hasta cuántas semanas para adelante se puede planificar
export const MAXIMO_ADELANTE = 52;
// La cuenta no acepta fechas anteriores
export const PRIMERA_SEMANA = "2020-01-06";

const indiceDelDia = (fecha) => (fecha.getDay() + 6) % 7;
const dosCifras = (numero) => String(numero).padStart(2, "0");

export function diaDeHoy(hoy = new Date()) {
    return DIAS[indiceDelDia(hoy)].valor;
}

export function diaSiguiente(dia) {
    return DIAS[(DIAS.findIndex(d => d.valor === dia) + 1) % DIAS.length].valor;
}

// La semana de una fecha
export function claveDeSemana(fecha = new Date()) {
    const lunes = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() - indiceDelDia(fecha));
    return `${lunes.getFullYear()}-${dosCifras(lunes.getMonth() + 1)}-${dosCifras(lunes.getDate())}`;
}

// La fecha que está a tantos días del lunes. Con el calendario y no con horas: un día puede tener 23
function fechaEn(semana, dias) {
    const [anio, mes, dia] = semana.split("-").map(Number);
    return new Date(anio, mes - 1, dia + dias);
}

export function sumarSemanas(semana, cantidad) {
    return claveDeSemana(fechaEn(semana, cantidad * 7));
}

// Los siete días con su fecha
export function fechasDeLaSemana(semana) {
    return DIAS.map((dia, i) => ({ ...dia, fecha: fechaEn(semana, i) }));
}

// Para lectores de pantalla y control por voz, un día que se ve como "Lun 28": empieza igual que lo que se ve
export const etiquetaDeDia = ({ nombre, fecha }) => `${nombre.slice(0, 3)} ${fecha.getDate()}, ${nombre.toLowerCase()}`;

export function nombreDeSemana(semana, actual) {
    if (semana === actual) return "Esta semana";
    if (semana === sumarSemanas(actual, -1)) return "Semana pasada";
    if (semana === sumarSemanas(actual, 1)) return "Semana que viene";
    return semana < actual ? "Semana anterior" : "Más adelante";
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// "28 dic al 3 ene"
export function rangoDeSemana(semana) {
    const [desde, hasta] = [fechaEn(semana, 0), fechaEn(semana, 6)];
    return `${desde.getDate()} ${MESES[desde.getMonth()]} al ${hasta.getDate()} ${MESES[hasta.getMonth()]}`;
}

// Las semanas que se dibujan en un mes: desde la que tiene el día 1 hasta la que tiene el último
export function semanasDelMes(anio, mes) {
    const semanas = [];
    const ultima = claveDeSemana(new Date(anio, mes + 1, 0));
    for (let semana = claveDeSemana(new Date(anio, mes, 1)); semana <= ultima; semana = sumarSemanas(semana, 1)) semanas.push(semana);
    return semanas;
}

// "Lunes · Almuerzo", o "Lunes 4 de enero · Almuerzo" si no es de la semana actual
export function describirComida({ semana, dia, franja }, actual) {
    if (semana === actual) return describirFranja(dia, franja);
    const { fecha } = fechasDeLaSemana(semana).find(d => d.valor === dia);
    const [nombreDia, nombreFranja] = describirFranja(dia, franja).split(" · ");
    return `${nombreDia} ${fecha.getDate()} de ${fecha.toLocaleDateString("es-AR", { month: "long" })} · ${nombreFranja}`;
}

// "lunes, almuerzo", para seguir después de "al"
export function comidaEnFrase(comida, actual) {
    return describirComida(comida, actual).toLowerCase().replace(" · ", ", ");
}

// Dónde está una receta esa semana, en orden: [{ dia, franja, item }]
export function lugaresDe(id, plan) {
    return DIAS.flatMap(({ valor: dia }) => FRANJAS.flatMap(({ valor: franja }) =>
        plan[dia][franja].filter(item => item.id === String(id)).map(item => ({ dia, franja, item }))));
}

// "mié, almuerzo", "mié, almuerzo y 2 más" o, si no es de la semana actual, "mié 6, almuerzo". `lugares` sale de lugaresDe
export function resumirLugares(lugares, semana, actual) {
    if (lugares.length === 0) return "";
    const { nombre, fecha } = fechasDeLaSemana(semana).find(({ valor }) => valor === lugares[0].dia);
    const comida = FRANJAS.find(({ valor }) => valor === lugares[0].franja).nombre.toLowerCase();
    return `${nombre.slice(0, 3).toLowerCase()}${semana === actual ? "" : ` ${fecha.getDate()}`}, ${comida}${lugares.length > 1 ? ` y ${lugares.length - 1}\u00a0más` : ""}`;
}

// A dónde se pasa en el calendario con cada tecla, o null si no es de moverse
export function fechaConTecla(fecha, tecla) {
    const [anio, mes, dia] = [fecha.getFullYear(), fecha.getMonth(), fecha.getDate()];
    const masDias = (dias) => new Date(anio, mes, dia + dias);
    // El 31 pasa al último día de los meses más cortos
    const masMeses = (meses) => new Date(anio, mes + meses, Math.min(dia, new Date(anio, mes + meses + 1, 0).getDate()));
    switch (tecla) {
        case "ArrowLeft": return masDias(-1);
        case "ArrowRight": return masDias(1);
        case "ArrowUp": return masDias(-7);
        case "ArrowDown": return masDias(7);
        case "Home": return masDias(-indiceDelDia(fecha));
        case "End": return masDias(6 - indiceDelDia(fecha));
        case "PageUp": return masMeses(-1);
        case "PageDown": return masMeses(1);
        default: return null;
    }
}

// Al volver a la app pudo empezar otra semana: quien veía la actual pasa a la nueva
export function semanaAlVolver({ elegida, actualAnterior, actualNueva }) {
    return elegida === actualAnterior ? actualNueva : elegida;
}

// La más reciente antes de esa, o null. Las semanas vacías no se guardan
export function ultimaSemanaConRecetas(planes, antesDe) {
    return Object.keys(planes).filter(semana => semana < antesDe).sort().at(-1) ?? null;
}

const itemsDe = (plan) => Object.values(plan ?? {}).flatMap(dia => Object.values(dia).flat());

export const contarRecetas = (plan) => itemsDe(plan).length;

// "9 recetas", o "9 comidas" si alguna es algo simple (una banana)
export function describirCantidad(plan) {
    const items = itemsDe(plan);
    const nombre = items.some(({ id }) => esSimple(id)) ? "comida" : "receta";
    return `${items.length} ${nombre}${items.length === 1 ? "" : "s"}`;
}

// La próxima comida sin nada de esa semana, o null. Merienda y colaciones no se proponen: no todos las usan
export function siguienteLibre(plan, { semana, dia, franja }) {
    const comidas = DIAS.flatMap(d => FRANJAS.map(f => ({ semana, dia: d.valor, franja: f.valor })));
    const desde = comidas.findIndex(comida => comida.dia === dia && comida.franja === franja);
    return comidas.slice(desde + 1).find(comida => ["desayuno", "almuerzo", "cena"].includes(comida.franja) && plan[comida.dia][comida.franja].length === 0) ?? null;
}

// Hasta qué hora se propone cada comida
const HORAS = [["desayuno", 10], ["almuerzo", 15], ["cena", 22]];

// La próxima comida libre según la hora, o null si no queda ninguna esa semana. A la noche tarde, desde mañana
export function proximaComida(planes, ahora = new Date()) {
    const franja = HORAS.find(([, hasta]) => ahora.getHours() < hasta)?.[0];
    const fecha = franja ? ahora : new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1);
    const comida = { semana: claveDeSemana(fecha), dia: diaDeHoy(fecha), franja: franja ?? "desayuno" };
    const plan = planes[comida.semana];
    return !plan || plan[comida.dia][comida.franja].length === 0 ? comida : siguienteLibre(plan, comida);
}

const TIPOS_POR_FRANJA = {
    desayuno: ["breakfast", "morning meal", "brunch"],
    almuerzo: ["lunch", "main course", "main dish"],
    merienda: ["snack", "dessert"],
    cena: ["dinner", "main course", "main dish"],
};

// Comida para la que sirve la receta, mejor si ese día está libre; si no se sabe, la `recordada`. No
// propone una donde ya está, salvo que esté en todas. Colaciones no se propone sola nunca
export function sugerirFranja(tipos, planDelDia, { id, recordada }) {
    const yaEsta = (franja) => planDelDia[franja].some(item => item.id === id);
    const franjas = FRANJAS.map(franja => franja.valor);
    const posibles = franjas.filter(franja => !yaEsta(franja) && tipos?.some(tipo => TIPOS_POR_FRANJA[franja]?.includes(tipo)));
    return posibles.find(franja => planDelDia[franja].length === 0)
        ?? posibles[0]
        ?? [recordada, ...franjas.filter(franja => franja !== "colaciones")].find(franja => !yaEsta(franja))
        ?? recordada;
}

// Para "Agregar al plan": desde `dia`, el primer lugar libre que le va a la receta o, si no se sabe su tipo, la comida
// `recordada` o la próxima libre. Si no queda ninguno esa semana, uno ocupado de ese día
export function proponerComida(tipos, plan, { semana, dia, id, recordada }) {
    const estaLibre = (comida) => plan[comida.dia][comida.franja].length === 0;
    const franjas = FRANJAS.map(franja => franja.valor).filter(franja => tipos?.some(tipo => TIPOS_POR_FRANJA[franja]?.includes(tipo)));
    const desde = DIAS.slice(DIAS.findIndex(d => d.valor === dia));
    const enUltimo = { semana, dia, franja: recordada };
    const libre = franjas.length > 0
        ? desde.flatMap(d => franjas.map(franja => ({ semana, dia: d.valor, franja }))).find(estaLibre)
        : estaLibre(enUltimo) ? enUltimo : siguienteLibre(plan, enUltimo);
    return libre ?? { semana, dia, franja: sugerirFranja(tipos, plan[dia], { id, recordada }) };
}
