import { describirFranja } from "../lib/constantes.js";

// Comida del plan para la que se está eligiendo ({ dia, franja }), en Buscar y en Favoritos: ahí
// "Agregar al plan" va directo, sin preguntar
export default function DestinoElegido({ destino, onCancelar }) {
    if (destino == null) return null;
    return (
        <div className="destino-elegido">
            <p><i className="fa-solid fa-calendar-week" aria-hidden="true"></i> Eligiendo para <strong>{describirFranja(destino.dia, destino.franja)}</strong></p>
            <button type="button" className="btn-link" onClick={onCancelar}>Cancelar</button>
        </div>
    );
}
