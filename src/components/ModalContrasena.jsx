import { useState } from "react";
import Modal from "./Modal.jsx";
import { CamposContrasenaNueva } from "./CamposIngreso.jsx";
import { cambiarContrasena } from "../lib/cuenta.js";
import { validarNuevaYRepetida } from "../lib/ingreso.js";

// "Cambiar contraseña" del menú de la cuenta (la sesión ya está iniciada)
export default function ModalContrasena({ onCerrar, onListo }) {
    const [contrasena, setContrasena] = useState("");
    const [repetida, setRepetida] = useState("");
    const [errores, setErrores] = useState({});
    const [enviando, setEnviando] = useState(false);

    async function enviar(e) {
        e.preventDefault();
        if (enviando) return;
        const encontrados = validarNuevaYRepetida(contrasena, repetida);
        setErrores(encontrados);
        if (encontrados.contrasena || encontrados.repetida) return;

        setEnviando(true);
        try {
            await cambiarContrasena(contrasena);
            onListo("Guardamos tu contraseña nueva");
        } catch (fallo) {
            setErrores({ general: fallo.message });
            setEnviando(false);
        }
    }

    return (
        <Modal id="modal-contrasena" abierto onCerrar={onCerrar} idTitulo="titulo-contrasena" idBotonCerrar="btnCerrarContrasena">
            <h3 id="titulo-contrasena">Cambiá tu contraseña</h3>
            <form onSubmit={enviar} noValidate>
                <CamposContrasenaNueva
                    etiqueta="Contraseña nueva"
                    contrasena={contrasena}
                    repetida={repetida}
                    errores={errores}
                    onContrasena={valor => { setContrasena(valor); setErrores({}); }}
                    onRepetida={valor => { setRepetida(valor); setErrores({}); }}
                />
                <div role="alert">{errores.general && <p className="mensaje-error">{errores.general}</p>}</div>
                <button type="submit" className="btn-principal" aria-busy={enviando}>{enviando ? "Un momento…" : "Guardar"}</button>
            </form>
        </Modal>
    );
}
