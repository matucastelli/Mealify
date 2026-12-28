import Modal from "./Modal.jsx";

// El tacho del planificador. `recetas` es cuántas se quitan
export default function ModalVaciarPlan({ recetas, hayComprados, onVaciar, onCerrar }) {
    return (
        <Modal id="modal-vaciar" abierto onCerrar={onCerrar} idTitulo="titulo-vaciar" idBotonCerrar="btnCerrarVaciar">
            <h3 id="titulo-vaciar">¿Vaciar el plan?</h3>
            <p className="ingreso-texto">
                {recetas === 1 ? "Se quita " : "Se quitan "}
                <strong>{recetas === 1 ? "1 receta" : `${recetas} recetas`}</strong>
                {hayComprados && " y se borra lo que tildaste en la lista de compras"}.
            </p>
            <button type="button" className="btn-principal" onClick={onVaciar}>Vaciar el plan</button>
            <button type="button" className="btn-secundario" onClick={onCerrar}>Cancelar</button>
        </Modal>
    );
}
