import { useId, useRef } from "react";
import { leerReceta } from "../lib/cacheRecetas.js";
import { formatearNumero } from "../lib/macros.js";
import { minutosDeReceta } from "../lib/textoReceta.js";
import Estrella from "./Estrella.jsx";
import ImagenReceta from "./ImagenReceta.jsx";

// "45 min" y "512 kcal". Los favoritos no los guardan: salen del detalle, si ya se vio
function datosDe(receta) {
    const completa = receta.macros ? receta : { ...receta, ...leerReceta(receta.id) };
    const minutos = minutosDeReceta(completa);
    const { macros } = completa;
    return [
        minutos && { icono: "fa-regular fa-clock", texto: `${minutos} min` },
        macros && { icono: "fa-solid fa-fire", texto: `${formatearNumero(macros.calorias)} kcal`, detalle: "por porción" },
    ].filter(Boolean);
}

// El lugar de una receta que todavía no llegó
export function TarjetaPorLlegar() {
    return (
        <div className="receta-card por-venir" aria-hidden="true">
            <div className="receta-foto"></div>
            <div className="receta-info"><span></span><span></span></div>
            <div className="btn-agregar-plan"></div>
        </div>
    );
}

// El título y la foto abren la receta. `enPlanDe(id)` dice en qué día y comida del plan ya está ("mié, almuerzo"), o ""
export default function RecetaCard({ receta, esFavorito, cargandoDetalle, enPlanDe, onToggleFavorito, onVerReceta, onAgregarPlan }) {
    const idTitulo = useId();
    const titulo = useRef(null);
    const datos = datosDe(receta);
    const enPlan = enPlanDe(receta.id);

    // Con el foco en el título, al cerrar la receta se vuelve a esta tarjeta
    function abrirDesdeFoto() {
        titulo.current.focus({ preventScroll: true });
        onVerReceta(receta.id);
    }

    return (
        <div className="receta-card">
            {/* No es un botón: con teclado y lectores de pantalla ya está el título, que hace lo mismo */}
            <div className={`receta-foto ${cargandoDetalle ? "cargando" : ""}`} onClick={abrirDesdeFoto}>
                {/* Sin descripción: sería el mismo texto que el título */}
                <ImagenReceta tamano="mediana" src={receta.image} />
                {cargandoDetalle && <i className="fa-solid fa-spinner" aria-hidden="true"></i>}
            </div>
            <div className="receta-info">
                <h3>
                    {/* Sin `disabled` mientras carga: un botón deshabilitado pierde el foco y el detalle
                        ya no tiene a dónde devolverlo al cerrarse. Tocarlo de nuevo solo repite el pedido */}
                    <button ref={titulo} id={idTitulo} type="button" className="receta-abrir" aria-haspopup="dialog" aria-busy={cargandoDetalle} onClick={() => onVerReceta(receta.id)}>{receta.title}</button>
                </h3>
                {datos.length > 0 && (
                    <ul className="receta-datos">
                        {datos.map(({ icono, texto, detalle }) => (
                            <li key={texto}>
                                <i className={icono} aria-hidden="true"></i> {texto}
                                {detalle && <span className="sr-only"> {detalle}</span>}
                            </li>
                        ))}
                    </ul>
                )}
                {enPlan && <p className="receta-en-plan"><i className="fa-solid fa-check" aria-hidden="true"></i> En tu plan: {enPlan}</p>}
            </div>
            <button
                className={`btn-favorito ${esFavorito ? "activo" : ""}`}
                aria-label={`Guardar ${receta.title} en favoritos`}
                aria-pressed={esFavorito}
                onClick={() => onToggleFavorito(receta)}
            >
                <Estrella llena={esFavorito} />
            </button>
            <button className={`btn-agregar-plan ${enPlan ? "otra-vez" : ""}`} aria-describedby={idTitulo} onClick={() => onAgregarPlan(receta)}>
                <i className="fa-solid fa-plus" aria-hidden="true"></i> {enPlan ? "Agregar otra vez" : "Agregar al plan"}
            </button>
        </div>
    );
}
