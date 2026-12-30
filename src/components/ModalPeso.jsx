import { useRef, useState } from "react";
import Modal from "./Modal.jsx";
import { mostrarErrores } from "../lib/errores.js";
import { formatearNumero, validarPerfil } from "../lib/macros.js";
import { cambioRaro, fechaDeHoy, formatearFecha } from "../lib/pesos.js";

// Una fecha anterior es un error al escribir el año
const PRIMERA_FECHA = "2000-01-01";

// "+ Cargar peso": arranca con el último peso, si hay, y la fecha de hoy, que se puede cambiar
export default function ModalPeso({ abierto, pesos, onGuardar, onCerrar }) {
    const campoKg = useRef(null);
    return (
        <Modal id="modal-peso" abierto={abierto} onCerrar={onCerrar} idTitulo="titulo-modal-peso" idBotonCerrar="btnCerrarPeso" refFoco={campoKg}>
            <FormularioPeso campoKg={campoKg} pesos={pesos} onGuardar={onGuardar} />
        </Modal>
    );
}

// Vive dentro del modal, así cada vez que se abre arranca de cero
function FormularioPeso({ campoKg, pesos, onGuardar }) {
    const hoy = fechaDeHoy();
    const [kg, setKg] = useState(pesos.length > 0 ? formatearNumero(pesos.at(-1).kg) : "");
    const [fecha, setFecha] = useState(hoy);
    const [eligiendoFecha, setEligiendoFecha] = useState(false);
    const [errores, setErrores] = useState({});
    // Con un peso muy distinto se pregunta una vez; al cambiar el número o la fecha, se vuelve a mirar
    const [raro, setRaro] = useState(null);

    function guardar(e) {
        e.preventDefault();
        const { valores, errores: nuevosErrores } = validarPerfil({ peso: kg });
        if (!fecha) nuevosErrores.fecha = "Elegí una fecha.";
        else if (fecha > hoy) nuevosErrores.fecha = "La fecha no puede ser después de hoy.";
        else if (fecha < PRIMERA_FECHA) nuevosErrores.fecha = "Elegí una fecha desde el año 2000.";
        if (Object.keys(nuevosErrores).length > 0) {
            mostrarErrores(e.currentTarget, () => setErrores(nuevosErrores));
            return;
        }
        const cambio = raro == null && cambioRaro(pesos, fecha, valores.peso);
        if (cambio) {
            setRaro(cambio);
            return;
        }
        onGuardar(fecha, valores.peso);
    }

    return (
        <form className="formulario-peso" onSubmit={guardar} noValidate>
            <div className="peso-modal-icono" aria-hidden="true">
                <i className="fa-solid fa-weight-hanging"></i>
            </div>
            <h3 id="titulo-modal-peso">Cargar peso</h3>
            <p className="peso-modal-ayuda">Una vez por semana alcanza</p>

            {/* label: tocar en cualquier parte del recuadro lleva al campo */}
            <label className="peso-modal-kg">
                <input
                    ref={campoKg}
                    id="peso-kg"
                    type="text"
                    inputMode="decimal"
                    aria-label="Peso en kg"
                    // Tan ancho como el número, así queda centrado junto a "kg"
                    style={{ width: `${Math.min(6, Math.max(2, kg.length))}ch` }}
                    value={kg}
                    aria-invalid={Boolean(errores.peso)}
                    aria-describedby={errores.peso ? "peso-kg-error" : undefined}
                    onChange={e => { setKg(e.target.value); setRaro(null); setErrores({ ...errores, peso: undefined }); }}
                />
                <span aria-hidden="true">kg</span>
            </label>
            {errores.peso && <p id="peso-kg-error" className="mensaje-error">{errores.peso}</p>}

            {eligiendoFecha ? (
                <div className="peso-modal-fecha">
                    <label htmlFor="peso-fecha">Fecha</label>
                    <input
                        id="peso-fecha"
                        type="date"
                        min={PRIMERA_FECHA}
                        max={hoy}
                        value={fecha}
                        autoFocus
                        aria-invalid={Boolean(errores.fecha)}
                        aria-describedby={errores.fecha ? "peso-fecha-error" : undefined}
                        onChange={e => { setFecha(e.target.value); setRaro(null); setErrores({ ...errores, fecha: undefined }); }}
                    />
                    {errores.fecha && <p id="peso-fecha-error" className="mensaje-error">{errores.fecha}</p>}
                </div>
            ) : (
                <button type="button" className="peso-fecha-chip" onClick={() => setEligiendoFecha(true)}>
                    <i className="fa-regular fa-calendar" aria-hidden="true"></i>
                    Hoy, {formatearFecha(hoy)}
                    <span className="sr-only">: cambiar fecha</span>
                    <i className="fa-solid fa-chevron-down" aria-hidden="true"></i>
                </button>
            )}

            <p className="peso-raro" role="alert">
                {raro && `¿Seguro? Son ${formatearNumero(Math.abs(raro.diferencia))} kg ${raro.diferencia > 0 ? "más" : "menos"} que el ${formatearFecha(raro.fecha)}.`}
            </p>
            <button type="submit" className="btn-pill">{raro ? "Guardar igual" : "Guardar peso"}</button>
            {raro && (
                <button type="button" className="btn-link" onClick={() => { setRaro(null); campoKg.current.select(); }}>Corregir</button>
            )}
        </form>
    );
}
