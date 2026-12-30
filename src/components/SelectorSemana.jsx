import { MAXIMO_ADELANTE, PRIMERA_SEMANA, nombreDeSemana, rangoDeSemana, sumarSemanas } from "../lib/semana.js";

// La semana que se ve, con flechas. Tocar la fecha abre el calendario; sin `onAbrirCalendario` es
// solo texto (en las ventanas de agregar, mover y repetir). Con `onVolver`, abajo ofrece volver a la actual
export default function SelectorSemana({ semana, actual, onCambiar, onAbrirCalendario, onVolver }) {
    const fecha = (
        <>
            <strong>{nombreDeSemana(semana, actual)}</strong>
            <span>
                {onAbrirCalendario && <i className="fa-regular fa-calendar" aria-hidden="true"></i>}
                {rangoDeSemana(semana)}
            </span>
        </>
    );

    // En los límites no se deshabilita del todo, así no se pierde el foco del teclado
    const flecha = (paso, icono, etiqueta) => {
        const nueva = sumarSemanas(semana, paso);
        const enElLimite = nueva < PRIMERA_SEMANA || nueva > sumarSemanas(actual, MAXIMO_ADELANTE);
        return (
            <button type="button" className="selector-semana-flecha" aria-label={etiqueta} aria-disabled={enElLimite} onClick={() => { if (!enElLimite) onCambiar(nueva); }}>
                <i className={`fa-solid ${icono}`} aria-hidden="true"></i>
            </button>
        );
    };

    return (
        <div className="selector-semana">
            <div className="selector-semana-fila" role="group" aria-label="Semana que se ve">
                {flecha(-1, "fa-chevron-left", "Semana anterior")}
                {onAbrirCalendario ? (
                    <button type="button" className="selector-semana-fecha" aria-haspopup="dialog" title="Abrir el calendario" onClick={onAbrirCalendario}>
                        {fecha}
                    </button>
                ) : (
                    <p className="selector-semana-fecha">{fecha}</p>
                )}
                {flecha(1, "fa-chevron-right", "Semana siguiente")}
            </div>
            <p className="sr-only" aria-live="polite">{nombreDeSemana(semana, actual)}, {rangoDeSemana(semana)}</p>
            {onVolver && semana !== actual && <VolverAEstaSemana onClick={onVolver} />}
        </div>
    );
}

export function VolverAEstaSemana({ onClick }) {
    return <button type="button" className="btn-link volver-semana" onClick={onClick}>Volver a esta semana</button>;
}
