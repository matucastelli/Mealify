import { useEffect, useRef } from "react";
import { enfocarTitulo } from "../lib/foco.js";
import { claveDeSemana, comidaEnFrase, describirComida } from "../lib/semana.js";

// Comida del plan para la que se está eligiendo ({ semana, dia, franja }), en Buscar y en Favoritos: ahí
// "Agregar al plan" va directo, sin preguntar. Cuando ya se eligió (`destino.agregada`) pregunta cómo seguir:
// con la `siguiente` comida libre, si queda alguna, o volver al plan
export default function DestinoElegido({ destino, siguiente, onCancelar, onSeguir, onVolver }) {
    const texto = useRef(null);
    const anterior = useRef(destino);

    // Lo que se tocó desaparece o queda lejos: el foco va al texto nuevo, que puede no estar a la vista
    useEffect(() => {
        const cambio = anterior.current != null && destino !== anterior.current;
        anterior.current = destino;
        if (!cambio) return;
        if (destino == null) {
            if (document.activeElement === document.body) enfocarTitulo();
            return;
        }
        texto.current.scrollIntoView({ block: "center" });
        texto.current.focus({ preventScroll: true });
    }, [destino]);

    if (destino == null) return null;
    const hoy = claveDeSemana();

    if (destino.agregada) {
        return (
            <div className="destino-elegido agregada">
                <p ref={texto} tabIndex={-1}><i className="fa-solid fa-circle-check" aria-hidden="true"></i> <strong>{destino.agregada}</strong> quedó en el {comidaEnFrase(destino, hoy)}</p>
                <div>
                    {siguiente && <button type="button" className="btn-principal" onClick={() => onSeguir(siguiente)}>Seguir: {comidaEnFrase(siguiente, siguiente.semana)}</button>}
                    <button type="button" className={siguiente ? "btn-secundario" : "btn-principal"} onClick={onVolver}>Volver al plan</button>
                </div>
            </div>
        );
    }
    return (
        <div className="destino-elegido">
            <p ref={texto} tabIndex={-1}><i className="fa-solid fa-calendar-week" aria-hidden="true"></i> Eligiendo para <strong>{describirComida(destino, hoy)}</strong></p>
            <button type="button" className="btn-link" onClick={onCancelar}>Cancelar</button>
        </div>
    );
}
