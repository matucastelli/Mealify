import { useState } from "react";
import Modal from "./Modal.jsx";

const PALABRA = "BORRAR";

// "Borrar mi cuenta" del menú. Hay que escribir la palabra: no se puede deshacer
export default function ModalBorrarCuenta({ onBorrar, onCerrar }) {
    const [palabra, setPalabra] = useState("");
    const [error, setError] = useState();
    const [borrando, setBorrando] = useState(false);

    async function enviar(e) {
        e.preventDefault();
        if (borrando) return;
        if (palabra.trim().toUpperCase() !== PALABRA) {
            setError(`Escribí ${PALABRA} para confirmar`);
            return;
        }
        setBorrando(true);
        setError(undefined);
        try {
            await onBorrar();
        } catch (fallo) {
            setError(fallo.message);
            setBorrando(false);
        }
    }

    // Mientras se borra no se puede cerrar: parecería que se canceló
    function cerrar() {
        if (!borrando) onCerrar();
    }

    return (
        <Modal id="modal-borrar" abierto onCerrar={cerrar} idTitulo="titulo-borrar" idBotonCerrar="btnCerrarBorrar">
            <h3 id="titulo-borrar">¿Borrar tu cuenta?</h3>
            <p className="ingreso-texto">Se borran la cuenta y todo lo que guardaste. No se puede deshacer.</p>
            <form onSubmit={enviar} noValidate>
                <div className="campo-perfil campo-ingreso">
                    <label htmlFor="borrar-palabra">Para confirmar, escribí {PALABRA}</label>
                    <input
                        id="borrar-palabra"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        value={palabra}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? "borrar-error" : undefined}
                        onChange={e => { setPalabra(e.target.value); setError(undefined); }}
                    />
                    {error && <p id="borrar-error" className="mensaje-error" role="alert">{error}</p>}
                </div>
                <button type="submit" className="btn-principal btn-peligro" aria-busy={borrando}>{borrando ? "Un momento…" : "Borrar mi cuenta"}</button>
                <button type="button" className="btn-secundario" onClick={cerrar}>Cancelar</button>
            </form>
        </Modal>
    );
}
