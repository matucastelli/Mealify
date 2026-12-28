import { useState } from "react";
import Modal from "./Modal.jsx";
import { CampoContrasena, CamposContrasenaNueva } from "./CamposIngreso.jsx";
import { cambiarContrasena, comprobarContrasena } from "../lib/cuenta.js";
import { mostrarErrores } from "../lib/errores.js";
import { validarContrasena, validarNuevaYRepetida } from "../lib/ingreso.js";

// "Cambiar contraseña" del menú de la cuenta (la sesión ya está iniciada). Pide la actual, por si
// quedó abierta en una compu compartida
export default function ModalContrasena({ email, onCerrar, onListo }) {
    const [actual, setActual] = useState("");
    const [contrasena, setContrasena] = useState("");
    const [repetida, setRepetida] = useState("");
    const [errores, setErrores] = useState({});
    const [enviando, setEnviando] = useState(false);

    async function enviar(e) {
        e.preventDefault();
        if (enviando) return;
        const formulario = e.currentTarget;
        const encontrados = { actual: validarContrasena(actual), ...validarNuevaYRepetida(contrasena, repetida) };
        if (Object.values(encontrados).some(Boolean)) {
            mostrarErrores(formulario, () => setErrores(encontrados));
            return;
        }

        setErrores({});
        setEnviando(true);
        try {
            if (!await comprobarContrasena(email, actual)) {
                mostrarErrores(formulario, () => {
                    setErrores({ actual: "Esa no es tu contraseña actual. Si no te la acordás, cerrá sesión y tocá “¿Olvidaste tu contraseña?” al entrar." });
                    setEnviando(false);
                });
                return;
            }
            await cambiarContrasena(contrasena);
            onListo("Guardamos tu contraseña nueva");
        } catch (fallo) {
            setErrores({ general: fallo.message });
            setEnviando(false);
        }
    }

    function cambiar(campo, setCampo) {
        return valor => {
            setCampo(valor);
            setErrores({ ...errores, [campo]: undefined, general: undefined });
        };
    }

    return (
        <Modal id="modal-contrasena" abierto onCerrar={onCerrar} idTitulo="titulo-contrasena" idBotonCerrar="btnCerrarContrasena">
            <h3 id="titulo-contrasena">Cambiá tu contraseña</h3>
            <form onSubmit={enviar} noValidate>
                <CampoContrasena
                    id="ingreso-actual"
                    etiqueta="Contraseña actual"
                    etiquetaOjo="Mostrar contraseña actual"
                    valor={actual}
                    error={errores.actual}
                    onCambiar={cambiar("actual", setActual)}
                />
                <CamposContrasenaNueva
                    etiqueta="Contraseña nueva"
                    contrasena={contrasena}
                    repetida={repetida}
                    errores={errores}
                    onContrasena={cambiar("contrasena", setContrasena)}
                    onRepetida={cambiar("repetida", setRepetida)}
                />
                <div role="alert">{errores.general && <p className="mensaje-error">{errores.general}</p>}</div>
                <button type="submit" className="btn-principal" aria-busy={enviando}>{enviando ? "Un momento…" : "Guardar"}</button>
            </form>
        </Modal>
    );
}
