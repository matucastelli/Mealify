import { nombrarAlergias } from "../lib/alergias.js";

// Donde se ven recetas que no pasaron por el filtro: Favoritos, el plan, las compras y "+ Agregar"
export function FranjaSinFiltrar({ alergias, children }) {
    if (alergias.length === 0) return null;
    return <FranjaAlergias alerta>Acá no filtramos por tus alergias ({nombrarAlergias(alergias)}). {children}</FranjaAlergias>;
}

// Renglón sobre las alergias propias. `alerta`: algo quedó sin filtrar
export default function FranjaAlergias({ alerta = false, children }) {
    return (
        <div className={`franja-alergias ${alerta ? "alerta" : ""}`}>
            <i className={`fa-solid ${alerta ? "fa-triangle-exclamation" : "fa-shield-heart"}`} aria-hidden="true"></i>
            <div>{children}</div>
        </div>
    );
}
