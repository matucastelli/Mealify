import { useState } from "react";
import { LARGO_CODIGO, LARGO_CONTRASENA, limpiarCodigo } from "../lib/ingreso.js";

export function CampoEmail({ valor, error, autoFocus, onCambiar }) {
    return (
        <div className="campo-perfil campo-ingreso">
            <label htmlFor="ingreso-email">Email</label>
            <input
                id="ingreso-email"
                type="email"
                autoComplete="username"
                autoFocus={autoFocus}
                value={valor}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "ingreso-email-error" : undefined}
                onChange={e => onCambiar(e.target.value)}
            />
            {error && <p id="ingreso-email-error" className="mensaje-error">{error}</p>}
        </div>
    );
}

// `nueva`: para elegir una contraseña (crear la cuenta o cambiarla) en lugar de escribir la actual
export function CampoContrasena({ etiqueta = "Contraseña", nueva = false, valor, error, autoFocus, onCambiar }) {
    const [visible, setVisible] = useState(false);
    const descripcion = [nueva && "ingreso-contrasena-ayuda", error && "ingreso-contrasena-error"].filter(Boolean).join(" ");
    return (
        <div className="campo-perfil campo-ingreso">
            <label htmlFor="ingreso-contrasena">{etiqueta}</label>
            <div className="campo-con-ojo">
                <input
                    id="ingreso-contrasena"
                    type={visible ? "text" : "password"}
                    autoComplete={nueva ? "new-password" : "current-password"}
                    autoFocus={autoFocus}
                    value={valor}
                    aria-invalid={Boolean(error)}
                    aria-describedby={descripcion || undefined}
                    onChange={e => onCambiar(e.target.value)}
                />
                <button type="button" aria-label="Mostrar contraseña" aria-pressed={visible} onClick={() => setVisible(!visible)}>
                    <i className={`fa-regular ${visible ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true"></i>
                </button>
            </div>
            {nueva && <p id="ingreso-contrasena-ayuda" className="campo-ayuda">Mínimo {LARGO_CONTRASENA} caracteres</p>}
            {error && <p id="ingreso-contrasena-error" className="mensaje-error">{error}</p>}
        </div>
    );
}

// Seis casilleros dibujados sobre un solo campo transparente: así funcionan pegar el código,
// el autocompletado del celular y los lectores de pantalla
export function CampoCodigo({ valor, error, idDescripcion, onCambiar }) {
    const [enfocado, setEnfocado] = useState(false);
    const activo = Math.min(valor.length, LARGO_CODIGO - 1);

    // Se escribe siempre al final, sin importar qué casillero se tocó (seleccionar todo sí se puede)
    function llevarAlFinal(e) {
        const { selectionStart, selectionEnd, value } = e.target;
        if (selectionStart === selectionEnd && selectionEnd !== value.length) {
            e.target.setSelectionRange(value.length, value.length);
        }
    }

    return (
        <div className="campo-perfil">
            <label htmlFor="ingreso-codigo">Código</label>
            <div className={`casilleros ${error ? "con-error" : ""}`}>
                <input
                    id="ingreso-codigo"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    value={valor}
                    aria-invalid={Boolean(error)}
                    aria-describedby={[idDescripcion, error && "ingreso-codigo-error"].filter(Boolean).join(" ")}
                    onChange={e => onCambiar(limpiarCodigo(e.target.value))}
                    onSelect={llevarAlFinal}
                    onFocus={() => setEnfocado(true)}
                    onBlur={() => setEnfocado(false)}
                />
                {Array.from({ length: LARGO_CODIGO }, (_, i) => (
                    <span key={i} className={`casillero ${enfocado && i === activo ? "activo" : ""}`} aria-hidden="true">{valor[i]}</span>
                ))}
            </div>
            {error && <p id="ingreso-codigo-error" className="mensaje-error">{error}</p>}
        </div>
    );
}
