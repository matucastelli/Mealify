import { useState } from "react";
import { CANTIDAD_REGLAS, LARGO_CODIGO, LARGO_CONTRASENA, limpiarCodigo, revisarContrasena } from "../lib/ingreso.js";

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

// `ayuda` va entre el campo y el error
export function CampoContrasena({
    id = "ingreso-contrasena", etiqueta = "Contraseña", nueva = false, valor, error, ayuda, etiquetaOjo = "Mostrar contraseña", autoFocus, onCambiar,
}) {
    const [visible, setVisible] = useState(false);
    const descripcion = [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(" ");
    return (
        <div className="campo-perfil campo-ingreso">
            <label htmlFor={id}>{etiqueta}</label>
            <div className="campo-con-ojo">
                <input
                    id={id}
                    type={visible ? "text" : "password"}
                    autoComplete={nueva ? "new-password" : "current-password"}
                    autoFocus={autoFocus}
                    value={valor}
                    aria-invalid={Boolean(error)}
                    aria-describedby={descripcion || undefined}
                    onChange={e => onCambiar(e.target.value)}
                />
                <button type="button" aria-label={etiquetaOjo} aria-pressed={visible} onClick={() => setVisible(!visible)}>
                    <i className={`fa-regular ${visible ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true"></i>
                </button>
            </div>
            {ayuda && <div id={`${id}-ayuda`}>{ayuda}</div>}
            {error && <p id={`${id}-error`} className="mensaje-error">{error}</p>}
        </div>
    );
}

// Barra que se llena con cada regla cumplida, y al lado qué falta. Con un error a la vista el texto
// se oculta, porque dirían lo mismo (salvo con el campo vacío: el error no dice las reglas)
function SeguridadContrasena({ contrasena, conError }) {
    const { cumplidas, falta } = revisarContrasena(contrasena);
    const texto = contrasena === "" ? `${LARGO_CONTRASENA} caracteres o más, con mayúscula, minúscula, número y símbolo`
        : falta === null ? "Listo: tiene todo lo necesario"
        : `Falta: ${falta}`;
    return (
        <>
            <div className={`barra-seguridad ${falta === null ? "completa" : ""}`} aria-hidden="true">
                {Array.from({ length: CANTIDAD_REGLAS }, (_, i) => <span key={i} className={i < cumplidas ? "cumplida" : ""}></span>)}
            </div>
            <p role="status" className="campo-ayuda">{(!conError || contrasena === "") && texto}</p>
        </>
    );
}

// Los dos campos para elegir una contraseña: al crear la cuenta, al recuperarla y al cambiarla
export function CamposContrasenaNueva({ etiqueta, contrasena, repetida, errores, autoFocus, onContrasena, onRepetida }) {
    return (
        <>
            <CampoContrasena
                etiqueta={etiqueta}
                nueva
                autoFocus={autoFocus}
                valor={contrasena}
                error={errores.contrasena}
                ayuda={<SeguridadContrasena contrasena={contrasena} conError={Boolean(errores.contrasena)} />}
                onCambiar={onContrasena}
            />
            <CampoContrasena
                id="ingreso-repetida"
                etiqueta="Repetí la contraseña"
                etiquetaOjo="Mostrar contraseña repetida"
                nueva
                valor={repetida}
                error={errores.repetida}
                onCambiar={onRepetida}
            />
        </>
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
            {/* Llega después de enviarlo, con el foco quizás ya en el campo: tiene que leerse solo */}
            {error && <p id="ingreso-codigo-error" className="mensaje-error" role="alert">{error}</p>}
        </div>
    );
}
