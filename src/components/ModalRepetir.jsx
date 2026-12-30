import { comidaEnFrase } from "../lib/semana.js";
import { esSimple } from "../lib/simples.js";
import CabeceraAsignar from "./CabeceraAsignar.jsx";
import Modal from "./Modal.jsx";
import OpcionesComida from "./OpcionesComida.jsx";
import SelectorSemana from "./SelectorSemana.jsx";
import VariosDias, { cuantosDias, detalleDeDias, diasPosibles } from "./VariosDias.jsx";

// Repetir una comida del plan (`item`) en varios días de una semana, todos en la misma `franja`.
// `semana`, `dias` y `franja` viven en App; `plan` es el de esa semana y `nombreDe` da el título de un item. Ver ModalAsignar
export default function ModalRepetir({ item, receta, plan, semana, actual, dias, franja, nombreDe, error, onCambiar, onConfirmar, onCerrar }) {
    const elegidos = diasPosibles(dias, item.id, plan, franja);
    const cuando = elegidos.length === 1 ? `el ${comidaEnFrase({ semana, dia: elegidos[0], franja }, actual)}` : elegidos.length > 1 && cuantosDias(elegidos, franja);

    return (
        <Modal id="modal-asignar" abierto onCerrar={onCerrar} idTitulo="titulo-modal-asignar" idBotonCerrar="btnCerrarAsignar">
            <CabeceraAsignar etiqueta={esSimple(item.id) ? "Repetir" : "Repetir receta"} receta={receta} />
            <SelectorSemana semana={semana} actual={actual} onCambiar={(nueva) => onCambiar({ semana: nueva })} />
            <fieldset className="asignar-grupo">
                <legend>Días <span className="asignar-ayuda">Tocá todos los que quieras</span></legend>
                <VariosDias id={item.id} plan={plan} semana={semana} franja={franja} elegidos={elegidos} onCambiar={(dias) => onCambiar({ dias })} />
            </fieldset>
            <OpcionesComida
                elegida={franja}
                detalleDe={(valor) => valor === franja ? detalleDeDias(elegidos, plan, franja, nombreDe) : ""}
                onElegir={(valor) => onCambiar({ franja: valor, dias: elegidos })}
            />
            <div className="ventana-pie">
                {error && <p className="mensaje-error" role="alert">{error}</p>}
                <button className="btn-principal" onClick={() => onConfirmar(elegidos)}>Repetir {cuando}</button>
            </div>
        </Modal>
    );
}
