import { FRANJAS } from "../lib/constantes.js";

// Las cinco comidas, una por renglón. `detalleDe(franja)` es lo que se lee a la derecha: qué hay ya ahí
export default function OpcionesComida({ elegida, detalleDe, onElegir }) {
    return (
        <fieldset className="asignar-grupo">
            <legend>Comida</legend>
            <div className="asignar-comidas">
                {FRANJAS.map(({ valor, nombre }) => (
                    <label key={valor} className={valor === elegida ? "elegida" : ""}>
                        <input type="radio" name="asignar-franja" checked={valor === elegida} onChange={() => onElegir(valor)} />
                        <span>
                            <strong>{nombre}</strong>
                            <span className="opcion-detalle">{detalleDe(valor)}</span>
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
