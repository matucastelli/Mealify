import { claveDeSemana, comidaEnFrase } from "../lib/semana.js";
import { FranjaSinFiltrar } from "./FranjaAlergias.jsx";
import ImagenReceta from "./ImagenReceta.jsx";
import Modal from "./Modal.jsx";

// "+ Agregar" de una franja del plan: elegir entre los favoritos, ir a buscar una receta o cargar algo
// simple (una banana)
export default function ModalElegirReceta({ destino, favoritos, alergias, idsEnFranja, onElegir, onBuscar, onElegirSimple, onCerrar }) {
    return (
        <Modal id="modal-elegir-receta" abierto onCerrar={onCerrar} idTitulo="titulo-modal-elegir" idBotonCerrar="btnCerrarElegir">
            <h3 id="titulo-modal-elegir">Agregar al {comidaEnFrase(destino, claveDeSemana())}</h3>
            {favoritos.length === 0 ? (
                <p className="modal-vacio">Todavía no guardaste favoritos. Buscá una receta para agregarla.</p>
            ) : (
                <>
                    <p className="modal-subtitulo">De tus favoritos</p>
                    <FranjaSinFiltrar alergias={alergias}>Revisá los ingredientes de cada receta.</FranjaSinFiltrar>
                    <ul className="lista-elegir-receta">
                        {favoritos.map(receta => {
                            const yaEsta = idsEnFranja.includes(String(receta.id));
                            return (
                                <li key={receta.id}>
                                    <button className="opcion-receta" disabled={yaEsta} onClick={() => onElegir(receta.id)}>
                                        <ImagenReceta tamano="chica" src={receta.image} />
                                        <span className="opcion-receta-titulo">{receta.title}</span>
                                        {yaEsta && <span className="opcion-receta-estado">Ya está</span>}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
            <button className="btn-filtro" id="btnBuscarParaPlan" onClick={onBuscar}>
                <i className="fa-solid fa-magnifying-glass"></i> Buscar recetas
            </button>
            <div className="simple-otras">
                <button className="btn-link" onClick={onElegirSimple}>Cargar algo simple</button>
            </div>
        </Modal>
    );
}
