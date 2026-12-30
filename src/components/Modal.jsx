import { useEffect, useRef, useState } from "react";
import { enfocarTitulo } from "../lib/foco.js";
import { registrarVentana } from "../lib/ventanas.js";

const SELECTOR_ENFOCABLES = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

// Menos que esto no es un teclado, sino las barras del navegador
const MINIMO_TECLADO = 100;

// Diálogo accesible: solo existe en el DOM mientras está abierto (así no quedan controles
// invisibles recibiendo foco), toma el foco al abrirse y lo mantiene adentro, se cierra con
// Escape o tocando el fondo, y al cerrarse devuelve el foco al elemento que lo abrió (si ya no está,
// al título de la sección). `refFoco` es el campo que toma el foco al abrirse, con su texto elegido.
export default function Modal({ id, abierto, onCerrar, idTitulo, idBotonCerrar, refFoco, children }) {
    if (!abierto) return null;
    return (
        <DialogoAbierto id={id} onCerrar={onCerrar} idTitulo={idTitulo} idBotonCerrar={idBotonCerrar} refFoco={refFoco}>
            {children}
        </DialogoAbierto>
    );
}

function DialogoAbierto({ id, onCerrar, idTitulo, idBotonCerrar, refFoco, children }) {
    const fondo = useRef(null);
    const contenido = useRef(null);
    // Se anota antes de dibujar: un campo con autoFocus ya habría cambiado el foco
    const [elementoAnterior] = useState(() => document.activeElement);
    const alCerrar = useRef(onCerrar);
    alCerrar.current = onCerrar;

    // El teclado del celular tapa la página en vez de achicarla: la ventana sube lo que ocupa
    useEffect(() => {
        const vista = window.visualViewport;
        if (vista == null) return;
        function acomodar() {
            const alto = fondo.current.offsetHeight;
            // Con zoom también se ve menos, pero no hay nada tapado
            const tapado = vista.scale > 1.05 ? 0 : alto - vista.height - vista.offsetTop;
            fondo.current.style.paddingBottom = tapado > MINIMO_TECLADO ? `${tapado}px` : "";
        }
        vista.addEventListener("resize", acomodar);
        vista.addEventListener("scroll", acomodar);
        return () => {
            vista.removeEventListener("resize", acomodar);
            vista.removeEventListener("scroll", acomodar);
        };
    }, []);

    // El botón Atrás la cierra como la ×
    useEffect(() => registrarVentana(() => alCerrar.current()), []);

    useEffect(() => {
        (refFoco?.current ?? contenido.current).focus();
        refFoco?.current?.select();

        function alPresionarTecla(e) {
            if (e.key === "Escape") {
                alCerrar.current();
                return;
            }
            if (e.key !== "Tab") return;

            // Mantiene el foco dentro del diálogo
            const enfocables = [...contenido.current.querySelectorAll(SELECTOR_ENFOCABLES)].filter(elemento => elemento.tabIndex >= 0);
            if (enfocables.length === 0) return;
            const primero = enfocables[0];
            const ultimo = enfocables[enfocables.length - 1];
            if (e.shiftKey && (document.activeElement === primero || document.activeElement === contenido.current)) {
                e.preventDefault();
                ultimo.focus();
            } else if (!e.shiftKey && document.activeElement === ultimo) {
                e.preventDefault();
                primero.focus();
            }
        }

        document.addEventListener("keydown", alPresionarTecla);
        return () => {
            document.removeEventListener("keydown", alPresionarTecla);
            if (elementoAnterior?.isConnected) elementoAnterior.focus();
            if (document.activeElement === document.body) enfocarTitulo();
        };
    }, []);

    return (
        <div ref={fondo} id={id} className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
            <div
                ref={contenido}
                className="modal-contenido"
                role="dialog"
                aria-modal="true"
                aria-labelledby={idTitulo}
                tabIndex={-1}
            >
                {/* Fija arriba: al bajar, lo que pasa por ahí queda detrás y la × no tapa nada */}
                <div className="modal-cabecera">
                    <button id={idBotonCerrar} className="btn-cerrar-modal" aria-label="Cerrar" onClick={onCerrar}>×</button>
                </div>
                {children}
            </div>
        </div>
    );
}
