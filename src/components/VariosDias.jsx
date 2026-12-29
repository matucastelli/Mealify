import { DIAS, FRANJAS } from "../lib/constantes.js";
import { fechasDeLaSemana } from "../lib/semana.js";
import OpcionFiltro from "./OpcionFiltro.jsx";

const ATAJOS = [
    { nombre: "Lunes a viernes", dias: DIAS.slice(0, 5).map(dia => dia.valor) },
    { nombre: "Toda la semana", dias: DIAS.map(dia => dia.valor) },
];

const enTexto = (franja) => FRANJAS.find(f => f.valor === franja).nombre.toLowerCase();

const tiene = (id, plan, dia, franja) => plan[dia][franja].some(item => item.id === String(id));

// De `dias`, en orden, los que todavía no tienen la receta en esa comida: al cambiar de comida o de semana
// puede que ya esté en alguno
export const diasPosibles = (dias, id, plan, franja) => DIAS.map(dia => dia.valor).filter(dia => dias.includes(dia) && !tiene(id, plan, dia, franja));

// Qué hay ya en esa comida, en los días elegidos
export function detalleDeDias(elegidos, plan, franja, nombreDe) {
    if (elegidos.length === 0) return "";
    if (elegidos.length === 1) return plan[elegidos[0]][franja].map(nombreDe).join(", ") || "Libre";
    const ocupados = elegidos.filter(dia => plan[dia][franja].length > 0);
    return ocupados.length === 0 ? `Libre los ${elegidos.length} días` : `Con algo ${ocupados.length} de los ${elegidos.length} días`;
}

// "4 días, desayuno"
export const cuantosDias = (elegidos, franja) => `${elegidos.length} días, ${enTexto(franja)}`;

// "martes, desayuno"
export const unDia = (dia, franja) => `${DIAS.find(({ valor }) => valor === dia).nombre.toLowerCase()}, ${enTexto(franja)}`;

// Los atajos y los siete días, para marcar varios. Los que ya tienen la receta (`id`) en esa `franja` no se pueden
// elegir. `elegidos` salen de `diasPosibles`; `plan` es el de esa semana
export default function VariosDias({ id, plan, semana, franja, elegidos, onCambiar }) {
    const alternar = (dia) => onCambiar(elegidos.includes(dia) ? elegidos.filter(otro => otro !== dia) : [...elegidos, dia]);

    return (
        <>
            <div className="asignar-atajos opciones-filtro">
                {ATAJOS.map(atajo => {
                    const dias = diasPosibles(atajo.dias, id, plan, franja);
                    const elegido = dias.length > 0 && dias.join() === elegidos.join();
                    return <OpcionFiltro key={atajo.nombre} elegida={elegido} onClick={() => onCambiar(elegido ? [] : dias)}>{atajo.nombre}</OpcionFiltro>;
                })}
            </div>
            <div className="asignar-dias varios">
                {fechasDeLaSemana(semana).map(({ valor, nombre, fecha }) => {
                    const elegido = elegidos.includes(valor);
                    const yaEsta = tiene(id, plan, valor, franja);
                    return (
                        <label key={valor} className={elegido ? "elegida" : yaEsta ? "ya-esta" : ""}>
                            <input
                                type="checkbox"
                                aria-label={`${nombre} ${fecha.getDate()}${yaEsta ? ", ya está" : ""}`}
                                checked={elegido}
                                disabled={yaEsta}
                                onChange={() => alternar(valor)}
                            />
                            {nombre.slice(0, 3)}
                            <strong>{fecha.getDate()}</strong>
                            <span className="asignar-marca">{elegido ? <i className="fa-solid fa-check" aria-hidden="true"></i> : yaEsta && "ya está"}</span>
                        </label>
                    );
                })}
            </div>
        </>
    );
}
