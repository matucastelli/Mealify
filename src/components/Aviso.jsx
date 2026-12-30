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

const escribe = (elemento) => elemento.isContentEditable || elemento.matches("textarea, select, input:not([type=checkbox], [type=radio], [type=range])");

// Con el mouse o el foco encima no se va; al salir, y con cada tecla, el tiempo empieza de nuevo. Ctrl+Z (o Cmd+Z)
// hace lo de "Deshacer" sin tener que llegar hasta el botón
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
        let temporizador;
        function contar() {
            clearTimeout(temporizador);
            temporizador = setTimeout(() => alCerrar.current(), aviso.accion || aviso.largo ? DURACION_CON_ACCION_MS : DURACION_MS);
        }
        contar();
        if (aviso.accion) document.addEventListener("keydown", contar);
        return () => {
            clearTimeout(temporizador);
            document.removeEventListener("keydown", contar);
        };
    }, [aviso, pausado]);

    const seDeshace = aviso.accion?.texto === "Deshacer";
    useEffect(() => {
        if (!seDeshace) return;
        function alPresionarTecla(e) {
            if (e.key.toLowerCase() !== "z" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.repeat) return;
            // Al escribir deshace lo escrito, y con una ventana abierta el foco no puede salir de ahí
            if (escribe(e.target) || document.querySelector("[aria-modal=true]")) return;
            e.preventDefault();
            usarAccion();
        }
        document.addEventListener("keydown", alPresionarTecla);
        return () => document.removeEventListener("keydown", alPresionarTecla);
    }, [aviso]);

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
            {aviso.accion && <button className="aviso-accion" aria-keyshortcuts={seDeshace ? "Control+Z Meta+Z" : undefined} onClick={usarAccion}>{aviso.accion.texto}</button>}
        </div>
    );
}
