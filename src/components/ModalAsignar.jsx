import { FRANJAS } from "../lib/constantes.js";
import { fechasDeLaSemana } from "../lib/semana.js";
import ImagenReceta from "./ImagenReceta.jsx";
import Modal from "./Modal.jsx";
import SelectorSemana from "./SelectorSemana.jsx";

// Elegir día y comida para una receta: agregarla al plan, moverla o repetirla. Muestra qué hay ya en
// cada comida. `accion` es el comienzo del botón ("Agregar al") y `nombreDe` da el título de un item.
// `receta` es { title, image, icono? }.
// La selección ({ semana, dia, franja }) vive en App, así se puede preelegir desde afuera. `plan` es
// el de esa semana, que se puede cambiar solo con `conSemana`
export default function ModalAsignar({ etiqueta, accion, receta, plan, actual, conSemana, nombreDe, seleccion, error, onCambiarSeleccion, onConfirmar, onCerrar }) {
    const dias = fechasDeLaSemana(seleccion.semana);
    const dia = dias.find(d => d.valor === seleccion.dia);
    const franja = FRANJAS.find(f => f.valor === seleccion.franja);
    const yaEstaEn = (valor) => plan[seleccion.dia][valor].some(item => item.id === String(receta.id));

    return (
        <Modal id="modal-asignar" abierto onCerrar={onCerrar} idTitulo="titulo-modal-asignar" idBotonCerrar="btnCerrarAsignar">
            <div className="asignar-receta">
                <ImagenReceta src={receta.image} icono={receta.icono} />
                <h3 id="titulo-modal-asignar">
                    <span className="asignar-etiqueta">{etiqueta}</span> <span className="asignar-titulo">{receta.title}</span>
                </h3>
            </div>
            {conSemana && (
                <SelectorSemana semana={seleccion.semana} actual={actual} onCambiar={(semana) => onCambiarSeleccion({ ...seleccion, semana })} />
            )}
            <fieldset className="asignar-grupo">
                <legend>Día</legend>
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
            </fieldset>
            <fieldset className="asignar-grupo">
                <legend>Comida</legend>
                <div className="asignar-comidas">
                    {FRANJAS.map(f => (
                        <label key={f.valor} className={f.valor === seleccion.franja ? "elegida" : ""}>
                            <input
                                type="radio"
                                name="asignar-franja"
                                checked={f.valor === seleccion.franja}
                                onChange={() => onCambiarSeleccion({ ...seleccion, franja: f.valor })}
                            />
                            <span>
                                <strong>{f.nombre}</strong>
                                <span className="opcion-detalle">{yaEstaEn(f.valor) ? "Ya está acá" : plan[seleccion.dia][f.valor].map(nombreDe).join(", ") || "Libre"}</span>
                            </span>
                        </label>
                    ))}
                </div>
            </fieldset>
            <div className="asignar-pie">
                {error && <p className="mensaje-error" role="alert">{error}</p>}
                <button className="btn-principal" onClick={onConfirmar}>
                    {accion} {dia.nombre.toLowerCase()}{seleccion.semana !== actual && ` ${dia.fecha.getDate()}`}, {franja.nombre.toLowerCase()}
                </button>
            </div>
        </Modal>
    );
}
