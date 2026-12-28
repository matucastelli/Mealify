import { useEffect, useRef, useState } from "react";
import { useEsMovil } from "../hooks/useEsMovil.js";
import Modal from "./Modal.jsx";
import Estrella from "./Estrella.jsx";
import ImagenReceta from "./ImagenReceta.jsx";
import BarrasMacros, { NumeroAnimado } from "./BarrasMacros.jsx";
import { avisoPorciones, textoPorciones } from "../lib/porciones.js";
import { filasMacros } from "../lib/macros.js";
import { traducirCategorias } from "../lib/traducciones.js";
import { textoDesdeHtml } from "../lib/textoHtml.js";

// `porcionesPlan` son las de esa comida para todas las personas, o null si no se abrió desde el plan
export default function ModalReceta({ abierto, receta, porcionesPlan, esFavorito, onToggleFavorito, onAgregarPlan, onCerrar }) {
    const esMovil = useEsMovil();
    const titulo = receta?.title;
    // Celular: fijas al pie de la hoja, con la ★ sola. Escritorio: junto a los datos
    const acciones = (
        <div className="receta-detallada-acciones">
            <button
                className={`btn-favorito-detalle ${esFavorito ? "activo" : ""}`}
                aria-label={`Guardar en favoritos: ${titulo}`}
                aria-pressed={esFavorito}
                onClick={onToggleFavorito}
            >
                <Estrella llena={esFavorito} />
                {!esMovil && (esFavorito ? " En favoritos" : " Guardar en favoritos")}
            </button>
            <button className="btn-ver-receta" aria-describedby="titulo-modal-receta" onClick={onAgregarPlan}>Agregar al plan</button>
        </div>
    );

    return (
        <Modal id="modal-receta" abierto={abierto && receta != null} onCerrar={onCerrar} idTitulo="titulo-modal-receta" idBotonCerrar="btnCerrarModal">
            <div id="modal-detalle">
                {esMovil && <BarraTitulo titulo={titulo} />}
                <div className="receta-detallada-wrapper">
                    <ImagenReceta src={receta?.image} alt={titulo} />
                    <h2 id="titulo-modal-receta" className="receta-detallada-titulo">{titulo}</h2>
                    <DatosReceta receta={receta} />
                    <MacrosReceta macros={receta?.macros} />
                    <span className="receta-detallada-categoria">
                        {traducirCategorias(receta?.dishTypes)}
                    </span>
                    {!esMovil && acciones}
                </div>
                <AvisoPorciones rinde={receta?.servings} necesarias={porcionesPlan} />
                <h3 className="modal-subtitulo">Ingredientes</h3>
                <ul>
                    {receta?.extendedIngredients?.map((ingrediente, i) => (
                        <li key={i}>{ingrediente.original}</li>
                    ))}
                </ul>
                <h3 className="modal-subtitulo">Preparación</h3>
                <Preparacion receta={receta} />
                {receta?.sourceUrl && (
                    <a className="link-receta-original" href={receta.sourceUrl} target="_blank" rel="noopener noreferrer">
                        Ver receta original{receta.sourceName && ` en ${receta.sourceName}`} <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                    </a>
                )}
                {esMovil && acciones}
            </div>
        </Modal>
    );
}

// Celular: al bajar y perder de vista el título, el nombre queda arriba, al lado de la ×.
// Es una copia: los lectores de pantalla ya tienen el título
function BarraTitulo({ titulo }) {
    const barra = useRef(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const ventana = barra.current.closest(".modal-contenido");
        const observador = new IntersectionObserver(
            ([entrada]) => setVisible(!entrada.isIntersecting && entrada.boundingClientRect.top < entrada.rootBounds.top),
            // El título deja de verse cuando pasa por detrás de la barra
            { root: ventana, rootMargin: `-${barra.current.offsetHeight}px 0px 0px 0px` },
        );
        observador.observe(ventana.querySelector("#titulo-modal-receta"));
        return () => observador.disconnect();
    }, []);

    return <div ref={barra} className={`receta-barra ${visible ? "visible" : ""}`} aria-hidden="true">{titulo}</div>;
}

// "45 min · 2 porciones"
function DatosReceta({ receta }) {
    const datos = [
        receta?.readyInMinutes > 0 && `${receta.readyInMinutes} min`,
        receta?.servings > 0 && textoPorciones(receta.servings),
    ].filter(Boolean);
    if (datos.length === 0) return null;

    return (
        <p className="receta-detallada-datos">
            <i className="fa-regular fa-clock" aria-hidden="true"></i> {datos.join(" · ")}
        </p>
    );
}

function AvisoPorciones({ rinde, necesarias }) {
    const aviso = avisoPorciones(rinde, necesarias);
    if (aviso == null) return null;
    return (
        <p className="aviso-porciones">
            <i className="fa-solid fa-user-group" aria-hidden="true"></i>
            <span><strong>{aviso.rinde}</strong> {aviso.lista}</span>
        </p>
    );
}

// Calorías por porción y una barra por macro con la parte de las calorías que aporta
function MacrosReceta({ macros }) {
    if (macros == null) {
        return <p className="macros-sin-datos">Sin datos de nutrición</p>;
    }
    return (
        <div className="receta-detallada-macros">
            <p className="macros-calorias"><strong><NumeroAnimado valor={macros.calorias} /> kcal</strong> por porción</p>
            <BarrasMacros filas={filasMacros(macros)} />
        </div>
    );
}

// Pasos numerados (analyzedInstructions); si la receta no los trae separados, el texto
// de las instrucciones, que Spoonacular manda en HTML
function Preparacion({ receta }) {
    const bloques = (receta?.analyzedInstructions ?? []).filter(bloque => bloque.steps?.length > 0);

    if (bloques.length > 0) {
        return bloques.map((bloque, i) => (
            <div key={i}>
                {bloques.length > 1 && bloque.name && <p className="pasos-receta-bloque">{bloque.name}</p>}
                <ol className="pasos-receta">
                    {bloque.steps.map(paso => <li key={paso.number}>{paso.step}</li>)}
                </ol>
            </div>
        ));
    }
    const { parrafos, sonPasos } = textoDesdeHtml(receta?.instructions ?? "");
    if (sonPasos) {
        return <ol className="pasos-receta">{parrafos.map((paso, i) => <li key={i}>{paso}</li>)}</ol>;
    }
    if (parrafos.length > 0) {
        return parrafos.map((parrafo, i) => <p key={i} className="parrafo-receta">{parrafo}</p>);
    }
    return <p className="sin-pasos">Esta receta no trae los pasos de preparación.</p>;
}
