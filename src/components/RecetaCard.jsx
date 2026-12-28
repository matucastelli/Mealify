import { useId } from "react";
import { traducirCategorias } from "../lib/traducciones.js";
import Estrella from "./Estrella.jsx";
import ImagenReceta from "./ImagenReceta.jsx";

export default function RecetaCard({ receta, esFavorito, cargandoDetalle, onToggleFavorito, onVerReceta, onAgregarPlan }) {
    const idTitulo = useId();
    return (
        <div className="receta-card">
            <ImagenReceta src={receta.image} alt={receta.title} />
            <div className="receta-info">
                <h3 id={idTitulo}>{receta.title}</h3>
                <p>{traducirCategorias(receta.dishTypes)}</p>
            </div>
            <button
                className={`btn-favorito ${esFavorito ? "activo" : ""}`}
                aria-label={`Guardar ${receta.title} en favoritos`}
                aria-pressed={esFavorito}
                onClick={() => onToggleFavorito(receta)}
            >
                <Estrella llena={esFavorito} />
            </button>
            <div className="receta-acciones">
                {/* Sin `disabled` mientras carga: un botón deshabilitado pierde el foco y el detalle
                    ya no tiene a dónde devolverlo al cerrarse. Tocarlo de nuevo solo repite el pedido */}
                <button
                    className="btn-ver-receta"
                    aria-busy={cargandoDetalle}
                    aria-describedby={idTitulo}
                    onClick={() => onVerReceta(receta.id)}
                >
                    {cargandoDetalle ? "Cargando…" : "Ver receta"}
                </button>
                <button className="btn-agregar-plan" aria-describedby={idTitulo} onClick={() => onAgregarPlan(receta.id)}>Agregar al plan</button>
            </div>
        </div>
    );
}
