import { contarRecetas, describirCantidad } from "../lib/semana.js";
import Modal from "./Modal.jsx";

// El tacho del planificador: vacía solo la semana que se ve. `plan` es el de esa semana y
// `rango`, sus fechas ("4 ene al 10 ene"), si no es la semana actual
export default function ModalVaciarPlan({ rango, plan, hayComprados, hayPropios, onVaciar, onCerrar }) {
    return (
        <Modal id="modal-vaciar" abierto onCerrar={onCerrar} idTitulo="titulo-vaciar" idBotonCerrar="btnCerrarVaciar">
            <h3 id="titulo-vaciar">{rango ? `¿Vaciar la semana del ${rango}?` : "¿Vaciar esta semana?"}</h3>
            <p className="ingreso-texto">
                {contarRecetas(plan) === 1 ? "Se quita " : "Se quitan "}
                <strong>{describirCantidad(plan)}</strong>
                {hayComprados && " y se borra lo que tildaste en su lista de compras"}.{hayPropios && " Lo que agregaste vos a esa lista no se borra."} Las demás semanas quedan como están.
            </p>
            <button type="button" className="btn-principal btn-peligro" onClick={onVaciar}>Vaciar la semana</button>
            <button type="button" className="btn-secundario" onClick={onCerrar}>Cancelar</button>
        </Modal>
    );
}
