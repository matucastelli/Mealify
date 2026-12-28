// La semana del plan, de lunes a domingo, contra el calendario (funciones puras). El plan no guarda
// fechas: siempre es el de la semana en curso
import { DIAS, FRANJAS } from "./constantes.js";

const indiceDeHoy = (hoy) => (hoy.getDay() + 6) % 7;

export function diaDeHoy(hoy = new Date()) {
    return DIAS[indiceDeHoy(hoy)].valor;
}

export function diaSiguiente(dia) {
    return DIAS[(DIAS.findIndex(d => d.valor === dia) + 1) % DIAS.length].valor;
}

// Los siete días con su fecha
export function fechasDeLaSemana(hoy = new Date()) {
    return DIAS.map((dia, i) => ({
        ...dia,
        fecha: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - indiceDeHoy(hoy) + i),
    }));
}

// "5 al 11 de enero" o "28 de diciembre al 3 de enero"
export function describirSemana(hoy = new Date()) {
    const semana = fechasDeLaSemana(hoy);
    const [desde, hasta] = [semana[0].fecha, semana.at(-1).fecha];
    const mes = fecha => fecha.toLocaleDateString("es-AR", { month: "long" });
    const mesInicio = desde.getMonth() === hasta.getMonth() ? "" : ` de ${mes(desde)}`;
    return `${desde.getDate()}${mesInicio} al ${hasta.getDate()} de ${mes(hasta)}`;
}

const TIPOS_POR_FRANJA = {
    desayuno: ["breakfast", "morning meal", "brunch"],
    almuerzo: ["lunch", "main course", "main dish"],
    cena: ["dinner", "main course", "main dish"],
};

// Comida para la que sirve la receta, mejor si ese día está libre. null si no se sabe
export function sugerirFranja(tipos, planDelDia) {
    const posibles = FRANJAS.map(franja => franja.valor).filter(franja => tipos?.some(tipo => TIPOS_POR_FRANJA[franja].includes(tipo)));
    return posibles.find(franja => planDelDia[franja].length === 0) ?? posibles[0] ?? null;
}
