import AvisoRevisar from "./AvisoRevisar.jsx";
import OpcionesAlergias from "./OpcionesAlergias.jsx";

// Cada una se guarda al tocarla
export default function TarjetaAlergias({ alergias, onAlternar }) {
    return (
        <div className="tarjeta-progreso tarjeta-alergias">
            <h3 id="titulo-alergias">Mis alergias</h3>
            <p className="datos-intro">Las sacamos de todas tus búsquedas. Son opcionales: al marcarlas aceptás que las guardemos para esto.</p>
            <OpcionesAlergias idTitulo="titulo-alergias" elegidas={alergias} onAlternar={onAlternar} />
            <AvisoRevisar />
        </div>
    );
}
