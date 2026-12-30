import { useEffect, useRef, useState } from "react";
import { useEsMovil } from "../hooks/useEsMovil.js";
import Modal from "./Modal.jsx";
import Estrella from "./Estrella.jsx";
import FranjaAlergias from "./FranjaAlergias.jsx";
import ImagenReceta from "./ImagenReceta.jsx";
import BarrasMacros, { NumeroAnimado } from "./BarrasMacros.jsx";
import { nombrarAlergias } from "../lib/alergias.js";
import { escalarIngrediente } from "../lib/cantidades.js";
import { siguienteParaCocinar, textoPorciones } from "../lib/porciones.js";
import { citaIngredientesPorNumero, minutosDeReceta } from "../lib/textoReceta.js";
import { filasMacros } from "../lib/macros.js";
import { traducirCategorias } from "../lib/traducciones.js";
import { textoDesdeHtml } from "../lib/textoHtml.js";

// `porcionesPlan` son las que hay que cocinar para esa comida, o null si no se abrió desde el plan. `enPlan` son los
// lugares del plan donde está, en palabras ("lunes, almuerzo"): `onRepetir` y `onMover` son para el primero
export default function ModalReceta({ abierto, receta, porcionesPlan, enPlan, alergias, esFavorito, onToggleFavorito, onAgregarPlan, onRepetir, onMover, onCerrar }) {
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
            <button className={`btn-agregar-plan ${enPlan.length > 0 ? "otra-vez" : ""}`} aria-describedby="titulo-modal-receta" onClick={onAgregarPlan}>{enPlan.length > 0 ? "Agregar otra vez" : "Agregar al plan"}</button>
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
                    {enPlan.length > 0 && <EnTuPlan lugares={enPlan} onRepetir={onRepetir} onMover={onMover} />}
                    {!esMovil && acciones}
                </div>
                {alergias.length > 0 && (
                    <FranjaAlergias>Revisá los ingredientes antes de cocinar, por tus alergias: {nombrarAlergias(alergias)}.</FranjaAlergias>
                )}
                <Cocina receta={receta} porcionesPlan={porcionesPlan} />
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

function EnTuPlan({ lugares: [primero, ...otros], onRepetir, onMover }) {
    return (
        <div className="receta-lugares">
            <p><i className="fa-solid fa-check" aria-hidden="true"></i> En tu plan: <strong>{primero}</strong></p>
            {otros.length > 0 && <p>También: {otros.join(" · ")}</p>}
            <div>
                <button type="button" className="btn-link" aria-label={`Repetir la del ${primero}`} onClick={onRepetir}>Repetir</button>
                <button type="button" className="btn-link" aria-label={`Mover la del ${primero}`} onClick={onMover}>Mover</button>
            </div>
        </div>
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

// "45 min · Rinde 2 porciones"
function DatosReceta({ receta }) {
    const minutos = minutosDeReceta(receta ?? {});
    const datos = [
        minutos && `${minutos} min`,
        receta?.servings > 0 && `Rinde ${textoPorciones(receta.servings)}`,
    ].filter(Boolean);
    if (datos.length === 0) return null;

    return (
        <p className="receta-detallada-datos">
            <i className={minutos ? "fa-regular fa-clock" : "fa-solid fa-utensils"} aria-hidden="true"></i> {datos.join(" · ")}
        </p>
    );
}

// Ingredientes y pasos. Las porciones empiezan en las del plan o en las que rinde, y cambiarlas no toca el
// plan ni la lista: es para mirar mientras se cocina. Al abrir la ventana empieza de nuevo
function Cocina({ receta, porcionesPlan }) {
    const rinde = receta?.servings > 0 ? receta.servings : null;
    const [porciones, setPorciones] = useState(porcionesPlan ?? rinde);
    const factor = rinde == null ? 1 : porciones / rinde;
    const concordar = receta?.idioma === "es";
    const Lista = citaIngredientesPorNumero(receta) ? "ol" : "ul";

    // En los límites los botones no se deshabilitan del todo, así no se pierde el foco del teclado
    const botonPaso = (paso, simbolo, etiqueta) => {
        const nuevas = siguienteParaCocinar(porciones, paso);
        return (
            <button type="button" className="btn-paso" aria-label={etiqueta} aria-disabled={nuevas == null} onClick={() => { if (nuevas != null) setPorciones(nuevas); }}>
                {simbolo}
            </button>
        );
    };

    return (
        <>
            <div className="ingredientes-cabecera">
                <h3 className="modal-subtitulo">Ingredientes</h3>
                {rinde != null && (
                    <div className="ingredientes-porciones" role="group" aria-label="Porciones para cocinar">
                        {botonPaso(-1, "−", "Menos porciones")}
                        <span aria-live="polite">Para {textoPorciones(porciones)}</span>
                        {botonPaso(1, "+", "Más porciones")}
                    </div>
                )}
            </div>
            <Lista className={Lista === "ol" ? "ingredientes-numerados" : undefined}>
                {receta?.extendedIngredients?.map((ingrediente, i) => (
                    <li key={i}>{escalarIngrediente(ingrediente.original, factor, { concordar })}</li>
                ))}
            </Lista>
            <h3 className="modal-subtitulo">Preparación</h3>
            {factor !== 1 && <p className="nota-pasos">Los pasos mencionan las cantidades originales, para {textoPorciones(rinde)}.</p>}
            <Preparacion receta={receta} />
        </>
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
