import { FRANJAS } from "../lib/constantes.js";
import { fechasDeLaSemana } from "../lib/semana.js";
import CabeceraAsignar from "./CabeceraAsignar.jsx";
import Modal from "./Modal.jsx";
import OpcionesComida from "./OpcionesComida.jsx";
import SelectorSemana from "./SelectorSemana.jsx";
import VariosDias, { cuantosDias, detalleDeDias, diasPosibles } from "./VariosDias.jsx";

// Elegir día y comida para una receta: agregarla al plan o moverla. Muestra qué hay ya en
// cada comida. `accion` es el comienzo del botón ("Agregar") y `nombreDe` da el título de un item.
// `receta` es { title, image, icono? }.
// La selección ({ semana, dia, franja }) vive en App, así se puede preelegir desde afuera. `plan` es
// el de esa semana, que se puede cambiar solo con `conSemana`. Con `conVarios` se puede pasar a elegir varios
// días: van en `seleccion.dias`, que es null mientras se elige uno solo, y `onConfirmar` recibe los elegidos.
// `origen`: al mover, de dónde sale. Mientras no se elija otro lugar, el botón lo pide
export default function ModalAsignar({ etiqueta, accion, receta, plan, actual, origen, conSemana, conVarios, nombreDe, seleccion, error, onCambiarSeleccion, onConfirmar, onCerrar }) {
    const dias = fechasDeLaSemana(seleccion.semana);
    const franja = FRANJAS.find(f => f.valor === seleccion.franja);
    const yaEstaEn = (valor) => plan[seleccion.dia][valor].some(item => item.id === String(receta.id));
    const varios = conVarios && seleccion.dias != null;
    const elegidos = varios ? diasPosibles(seleccion.dias, receta.id, plan, seleccion.franja) : [seleccion.dia];

    const sinDestino = origen != null && origen.dia === seleccion.dia && origen.franja === seleccion.franja;

    // Se pasa de uno a varios con el que estaba, y de varios a uno con el primero
    const alternarVarios = () => onCambiarSeleccion({ ...seleccion, dia: elegidos[0] ?? seleccion.dia, dias: varios ? null : [seleccion.dia] });

    function detalle(valor) {
        if (varios) return valor === seleccion.franja ? detalleDeDias(elegidos, plan, valor, nombreDe) : "";
        return yaEstaEn(valor) ? "Ya está acá" : plan[seleccion.dia][valor].map(nombreDe).join(", ") || "Libre";
    }

    function cuando() {
        if (elegidos.length === 0) return "";
        if (elegidos.length > 1) return `a ${cuantosDias(elegidos, seleccion.franja)}`;
        const dia = dias.find(d => d.valor === elegidos[0]);
        return `al ${dia.nombre.toLowerCase()}${seleccion.semana === actual ? "" : ` ${dia.fecha.getDate()}`}, ${franja.nombre.toLowerCase()}`;
    }

    return (
        <Modal id="modal-asignar" abierto onCerrar={onCerrar} idTitulo="titulo-modal-asignar" idBotonCerrar="btnCerrarAsignar">
            <CabeceraAsignar etiqueta={etiqueta} receta={receta} />
            {conSemana && (
                <SelectorSemana semana={seleccion.semana} actual={actual} onCambiar={(semana) => onCambiarSeleccion({ ...seleccion, semana })} />
            )}
            <fieldset className={`asignar-grupo ${conVarios ? "con-varios" : ""}`}>
                <legend>{varios ? "Días" : "Día"}</legend>
                {conVarios && (
                    <button type="button" className={`btn-filtro ${varios ? "elegido" : ""}`} aria-pressed={varios} onClick={alternarVarios}>
                        <i className={`fa-regular ${varios ? "fa-square-check" : "fa-square"}`} aria-hidden="true"></i>Varios días
                    </button>
                )}
                {varios ? (
                    <VariosDias id={receta.id} plan={plan} semana={seleccion.semana} franja={seleccion.franja} elegidos={elegidos} onCambiar={(dias) => onCambiarSeleccion({ ...seleccion, dias })} />
                ) : (
                    <div className="asignar-dias">
                        {dias.map(d => (
                            <label key={d.valor} className={d.valor === seleccion.dia ? "elegida" : ""}>
                                <input
                                    type="radio"
                                    name="asignar-dia"
                                    aria-label={`${d.nombre} ${d.fecha.getDate()}`}
                                    checked={d.valor === seleccion.dia}
                                    onChange={() => onCambiarSeleccion({ ...seleccion, dia: d.valor })}
                                />
                                {d.nombre.slice(0, 3)}
                                <strong>{d.fecha.getDate()}</strong>
                            </label>
                        ))}
                    </div>
                )}
            </fieldset>
            <OpcionesComida
                elegida={seleccion.franja}
                detalleDe={detalle}
                onElegir={(valor) => onCambiarSeleccion({ ...seleccion, franja: valor })}
            />
            <div className="ventana-pie">
                {error && <p className="mensaje-error" role="alert">{error}</p>}
                <button className="btn-principal" aria-disabled={sinDestino} onClick={() => onConfirmar(elegidos)}>{sinDestino ? "Elegí a dónde moverla" : `${accion} ${cuando()}`}</button>
            </div>
        </Modal>
    );
}
