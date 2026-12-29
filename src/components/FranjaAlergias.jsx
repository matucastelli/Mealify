// Renglón sobre las alergias propias, en Buscar, en Favoritos y en la receta. `alerta`: algo quedó sin filtrar
export default function FranjaAlergias({ alerta = false, children }) {
    return (
        <div className={`franja-alergias ${alerta ? "alerta" : ""}`}>
            <i className={`fa-solid ${alerta ? "fa-triangle-exclamation" : "fa-shield-heart"}`} aria-hidden="true"></i>
            <div>{children}</div>
        </div>
    );
}
