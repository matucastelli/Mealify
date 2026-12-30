import { useId, useRef } from "react";
import { leerReceta } from "../lib/cacheRecetas.js";
import { formatearNumero } from "../lib/macros.js";
import { minutosDeReceta } from "../lib/textoReceta.js";
import { traducirCategorias } from "../lib/traducciones.js";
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

// El título y la foto abren la receta
export default function RecetaCard({ receta, esFavorito, cargandoDetalle, onToggleFavorito, onVerReceta, onAgregarPlan }) {
    const idTitulo = useId();
    const titulo = useRef(null);
    const datos = datosDe(receta);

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
                {datos.length > 0 ? (
                    <ul className="receta-datos">
                        {datos.map(({ icono, texto, detalle }) => (
                            <li key={texto}>
                                <i className={icono} aria-hidden="true"></i> {texto}
                                {detalle && <span className="sr-only"> {detalle}</span>}
                            </li>
                        ))}
                    </ul>
                ) : receta.dishTypes?.length > 0 && <p>{traducirCategorias(receta.dishTypes)}</p>}
            </div>
            <button
                className={`btn-favorito ${esFavorito ? "activo" : ""}`}
                aria-label={`Guardar ${receta.title} en favoritos`}
                aria-pressed={esFavorito}
                onClick={() => onToggleFavorito(receta)}
            >
                <Estrella llena={esFavorito} />
            </button>
            <button className="btn-agregar-plan" aria-describedby={idTitulo} onClick={() => onAgregarPlan(receta)}>
                <i className="fa-solid fa-plus" aria-hidden="true"></i> Agregar al plan
            </button>
        </div>
    );
}
