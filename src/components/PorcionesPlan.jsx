import { useEffect, useRef } from "react";
import { numeroDePorciones, siguientePorcion, textoPorciones } from "../lib/porciones.js";
import { registrarVentana } from "../lib/ventanas.js";

// Cuántas porciones de una comida del plan come quien usa la app: una etiqueta que, al tocarla, se cambia ahí mismo por
// los botones − y +. Se cierra con Escape o tocando afuera. `breve`, en la tabla de la compu: dice "1 porción", sin
// "Comés", y se cierra también con "Listo" y con Atrás
export default function PorcionesPlan({ breve = false, porciones, aviso, nombre, abierto, onAbrir, onCerrar, onCambiar }) {
    const caja = useRef(null);
    const etiqueta = useRef(null);
    const botonMas = useRef(null);
    const estabaAbierto = useRef(abierto);

    // Lo que se tocó desaparece: el foco pasa a "+" y, al cerrar, vuelve a la etiqueta, salvo que se
    // haya tocado otro control
    useEffect(() => {
        if (abierto === estabaAbierto.current) return;
        estabaAbierto.current = abierto;
        if (abierto) botonMas.current.focus({ preventScroll: true });
        else if (document.activeElement === document.body) etiqueta.current.focus({ preventScroll: true });
    }, [abierto]);

    useEffect(() => {
        if (!abierto) return;
        const alApretar = (e) => { if (e.key === "Escape") onCerrar(); };
        const alTocar = (e) => { if (!caja.current.contains(e.target)) onCerrar(); };
        document.addEventListener("keydown", alApretar);
        // Antes que el control tocado (true): si es la etiqueta de otra comida, se cierra esta y se abre aquella
        document.addEventListener("click", alTocar, true);
        return () => {
            document.removeEventListener("keydown", alApretar);
            document.removeEventListener("click", alTocar, true);
        };
    }, [abierto, onCerrar]);

    useEffect(() => {
        if (abierto && breve) return registrarVentana(onCerrar, { tapaLaPagina: false });
    }, [abierto, breve, onCerrar]);

    // En los límites los botones no se deshabilitan del todo, así no se pierde el foco del teclado
    const botonPaso = (paso, simbolo, nombrePaso, ref) => {
        const nuevas = siguientePorcion(porciones, paso);
        return (
            <button ref={ref} type="button" className="btn-paso" aria-label={nombrePaso} aria-disabled={nuevas == null} onClick={() => { if (nuevas != null) onCambiar(nuevas); }}>
                {simbolo}
            </button>
        );
    };

    return (
        // La tarjeta se arrastra; desde acá no
        <div ref={caja} className="porciones-plan" draggable onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}>
            {abierto ? (
                <div className="porciones-plan-abierta" role="group" aria-label={`Porciones de ${nombre} que comés vos`}>
                    <span>¿Cuánto comés vos?</span>
                    <div className="porciones-plan-pasos">
                        {botonPaso(-1, "−", "Menos porciones")}
                        <span aria-live="polite">
                            <span aria-hidden="true">{numeroDePorciones(porciones)}</span>
                            <span className="sr-only">{textoPorciones(porciones)}</span>
                        </span>
                        {botonPaso(1, "+", "Más porciones", botonMas)}
                    </div>
                    {breve && <button type="button" className="btn-listo" onClick={onCerrar}>Listo</button>}
                    {/* Abajo: si apareciera arriba, correría los botones mientras se tocan */}
                    <p className="porciones-plan-aviso" aria-live="polite">{aviso}</p>
                </div>
            ) : (
                <button ref={etiqueta} type="button" className="porciones-plan-etiqueta" title={breve ? "Cambiar cuánto comés" : undefined} aria-label={`Comés ${textoPorciones(porciones)} de ${nombre}: cambiar`} onClick={onAbrir}>
                    {breve ? textoPorciones(porciones) : <>Comés {textoPorciones(porciones)} <i className="fa-solid fa-chevron-down" aria-hidden="true"></i></>}
                </button>
            )}
        </div>
    );
}
