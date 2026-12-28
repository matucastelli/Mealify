import { claveDeSemana, describirComida } from "../lib/semana.js";

// Comida del plan para la que se está eligiendo ({ semana, dia, franja }), en Buscar y en Favoritos: ahí
// "Agregar al plan" va directo, sin preguntar
export default function DestinoElegido({ destino, onCancelar }) {
    if (destino == null) return null;
    return (
        <div className="destino-elegido">
            <p><i className="fa-solid fa-calendar-week" aria-hidden="true"></i> Eligiendo para <strong>{describirComida(destino, claveDeSemana())}</strong></p>
            <button type="button" className="btn-link" onClick={onCancelar}>Cancelar</button>
        </div>
    );
}
