import { useEffect, useRef, useState } from "react";

const DURACION_MS = 4000;
const DURACION_CON_ACCION_MS = 8000;

// Mensaje breve abajo de la pantalla. La región live existe siempre y solo cambia su
// contenido, así los lectores de pantalla anuncian cada aviso nuevo.
export default function Aviso({ aviso, onCerrar }) {
    return (
        <div className="aviso-region" role="status" aria-live="polite">
            {aviso && <AvisoVisible aviso={aviso} onCerrar={onCerrar} />}
        </div>
    );
}

// Con el mouse o el foco encima no se va; al salir, el tiempo empieza de nuevo
function AvisoVisible({ aviso, onCerrar }) {
    const caja = useRef(null);
    const focoAnterior = useRef(null);
    const [conMouse, setConMouse] = useState(false);
    const [conFoco, setConFoco] = useState(false);
    const pausado = conMouse || conFoco;
    // En un ref, así un re-render del padre no reinicia el temporizador
    const alCerrar = useRef(onCerrar);
    alCerrar.current = onCerrar;

    // Si otro aviso lo reemplaza y ya no tiene botón, el foco se pierde sin avisar
    useEffect(() => {
        setConFoco(caja.current.contains(document.activeElement));
    }, [aviso]);

    // Cada aviso nuevo es otro objeto, así que el temporizador arranca de cero
    useEffect(() => {
        if (pausado) return;
        const temporizador = setTimeout(() => alCerrar.current(), aviso.accion ? DURACION_CON_ACCION_MS : DURACION_MS);
        return () => clearTimeout(temporizador);
    }, [aviso, pausado]);

    function usarAccion() {
        aviso.accion.onClick();
        onCerrar();
        // El botón desaparece: si la acción no llevó el foco a otro lado, vuelve a donde estaba
        requestAnimationFrame(() => {
            if (document.activeElement === document.body) focoAnterior.current?.focus();
        });
    }

    return (
        <div
            ref={caja}
            className="aviso"
            // Al tocar con el dedo también "entra" el puntero, pero no se sabe cuándo sale
            onPointerEnter={(e) => { if (e.pointerType === "mouse") setConMouse(true); }}
            onPointerLeave={() => setConMouse(false)}
            onFocus={(e) => { focoAnterior.current = e.relatedTarget; setConFoco(true); }}
            onBlur={() => setConFoco(false)}
        >
            <span>{aviso.texto}</span>
            {aviso.accion && <button className="aviso-accion" onClick={usarAccion}>{aviso.accion.texto}</button>}
        </div>
    );
}
