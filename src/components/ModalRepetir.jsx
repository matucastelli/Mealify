import { DIAS, FRANJAS } from "../lib/constantes.js";
import { esSimple } from "../lib/simples.js";
import { fechasDeLaSemana } from "../lib/semana.js";
import CabeceraAsignar from "./CabeceraAsignar.jsx";
import Modal from "./Modal.jsx";
import OpcionesComida from "./OpcionesComida.jsx";
import OpcionFiltro from "./OpcionFiltro.jsx";

const ATAJOS = [
    { nombre: "Lunes a viernes", dias: DIAS.slice(0, 5).map(dia => dia.valor) },
    { nombre: "Toda la semana", dias: DIAS.map(dia => dia.valor) },
];

// Repetir una comida del plan (`item`) en varios días de la misma semana, todos en la misma `franja`. Los días que
// ya la tienen no se pueden elegir. `dias` y `franja` viven en App; `plan` es el de esa semana y `nombreDe` da el
// título de un item. Ver ModalAsignar
export default function ModalRepetir({ item, receta, plan, semana, dias, franja, nombreDe, error, onCambiar, onConfirmar, onCerrar }) {
    const yaEsta = (dia) => plan[dia][franja].some(({ id }) => id === item.id);
    const posibles = (lista) => lista.filter(dia => !yaEsta(dia));
    // Al cambiar de comida puede que ya esté en alguno de los elegidos
    const elegidos = DIAS.map(dia => dia.valor).filter(dia => dias.includes(dia) && !yaEsta(dia));
    const franjaEnTexto = FRANJAS.find(f => f.valor === franja).nombre.toLowerCase();

    const alternar = (dia) => onCambiar({ dias: elegidos.includes(dia) ? elegidos.filter(otro => otro !== dia) : [...elegidos, dia] });

    // Solo de la comida elegida: cuántos de esos días ya tienen algo
    function detalle(valor) {
        if (valor !== franja || elegidos.length === 0) return "";
        const ocupados = elegidos.filter(dia => plan[dia][franja].length > 0);
        if (elegidos.length === 1) return plan[elegidos[0]][franja].map(nombreDe).join(", ") || "Libre";
        return ocupados.length === 0 ? `Libre los ${elegidos.length} días` : `Con algo ${ocupados.length} de los ${elegidos.length} días`;
    }

    const cuando = elegidos.length === 1
        ? `el ${DIAS.find(dia => dia.valor === elegidos[0]).nombre.toLowerCase()}, ${franjaEnTexto}`
        : elegidos.length > 1 && `${elegidos.length} días, ${franjaEnTexto}`;

    return (
        <Modal id="modal-asignar" abierto onCerrar={onCerrar} idTitulo="titulo-modal-asignar" idBotonCerrar="btnCerrarAsignar">
            <CabeceraAsignar etiqueta={esSimple(item.id) ? "Repetir" : "Repetir receta"} receta={receta} />
            <fieldset className="asignar-grupo">
                <legend>Días <span className="asignar-ayuda">Tocá todos los que quieras</span></legend>
                <div className="asignar-atajos opciones-filtro">
                    {ATAJOS.map(atajo => {
                        const dias = posibles(atajo.dias);
                        const elegido = dias.length > 0 && dias.join() === elegidos.join();
                        return <OpcionFiltro key={atajo.nombre} elegida={elegido} onClick={() => onCambiar({ dias: elegido ? [] : dias })}>{atajo.nombre}</OpcionFiltro>;
                    })}
                </div>
                <div className="asignar-dias varios">
                    {fechasDeLaSemana(semana).map(({ valor, nombre, fecha }) => {
                        const elegido = elegidos.includes(valor);
                        return (
                            <label key={valor} className={elegido ? "elegida" : yaEsta(valor) ? "ya-esta" : ""}>
                                <input
                                    type="checkbox"
                                    aria-label={`${nombre} ${fecha.getDate()}${yaEsta(valor) ? ", ya está" : ""}`}
                                    checked={elegido}
                                    disabled={yaEsta(valor)}
                                    onChange={() => alternar(valor)}
                                />
                                {nombre.slice(0, 3)}
                                <strong>{fecha.getDate()}</strong>
                                <span className="asignar-marca">{elegido ? <i className="fa-solid fa-check" aria-hidden="true"></i> : yaEsta(valor) && "ya está"}</span>
                            </label>
                        );
                    })}
                </div>
            </fieldset>
            <OpcionesComida elegida={franja} detalleDe={detalle} onElegir={(valor) => onCambiar({ franja: valor, dias: elegidos })} />
            <div className="ventana-pie">
                {error && <p className="mensaje-error" role="alert">{error}</p>}
                <button className="btn-principal" onClick={() => onConfirmar(elegidos)}>Repetir {cuando}</button>
            </div>
        </Modal>
    );
}
