import { useState } from "react";
import Modal from "./Modal.jsx";
import { CampoContrasena } from "./CamposIngreso.jsx";
import { cambiarContrasena } from "../lib/cuenta.js";
import { validarContrasenaNueva } from "../lib/ingreso.js";

// "Cambiar contraseña" del menú de la cuenta (la sesión ya está iniciada)
export default function ModalContrasena({ onCerrar, onListo }) {
    const [contrasena, setContrasena] = useState("");
    const [error, setError] = useState();
    const [enviando, setEnviando] = useState(false);

    async function enviar(e) {
        e.preventDefault();
        if (enviando) return;
        const invalida = validarContrasenaNueva(contrasena);
        setError(invalida);
        if (invalida) return;

        setEnviando(true);
        try {
            await cambiarContrasena(contrasena);
            onListo("Guardamos tu contraseña nueva");
        } catch (fallo) {
            setError(fallo.message);
            setEnviando(false);
        }
    }

    return (
        <Modal id="modal-contrasena" abierto onCerrar={onCerrar} idTitulo="titulo-contrasena" idBotonCerrar="btnCerrarContrasena">
            <h3 id="titulo-contrasena">Cambiá tu contraseña</h3>
            <form onSubmit={enviar} noValidate>
                <CampoContrasena
                    etiqueta="Contraseña nueva"
                    nueva
                    valor={contrasena}
                    error={error}
                    onCambiar={valor => { setContrasena(valor); setError(undefined); }}
                />
                <button type="submit" className="btn-principal" aria-busy={enviando}>{enviando ? "Un momento…" : "Guardar"}</button>
            </form>
        </Modal>
    );
}
