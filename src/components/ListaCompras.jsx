import { useRef } from "react";
import { agruparPorPasillo } from "../lib/listaCompras.js";
import { MAX_PERSONAS } from "../lib/constantes.js";
import AvisoFaltantes from "./AvisoFaltantes.jsx";
import SelectorSemana from "./SelectorSemana.jsx";

// Es la de la semana que se ve, la misma que en el plan.
// `fallidas` son las recetas del plan que no se pudieron traer y `noDisponibles` las que ya no existen:
// sus ingredientes faltan en la lista, y hay que decirlo.
// `ingredientes` son todos los del plan. Los limpiados (`ocultas`) no se listan, pero cuentan como
// comprados: así el avance no se pierde. `faltaMas` son los que se habían comprado y ya no alcanzan
export default function ListaCompras({ oculto, semana, actual, onCambiarSemana, onAbrirCalendario, onVolver, sinRecetas, planVacio, ingredientes: todos, cargando, fallidas, noDisponibles, reintentando, onReintentar, marcadas, ocultas, faltaMas, personas, onCambiarPersonas, onToggleCompra, onLimpiar, onRestaurar, onIrAlPlan }) {
    const titulo = useRef(null);
    const ingredientes = todos.filter(ingrediente => !ocultas.includes(ingrediente.clave));
    const hayMarcados = ingredientes.some(ingrediente => marcadas.includes(ingrediente.clave));
    const hayOcultos = ingredientes.length < todos.length;
    const comprados = todos.length - ingredientes.filter(ingrediente => !marcadas.includes(ingrediente.clave)).length;

    // El botón que se tocó desaparece: el foco pasa al título
    function usar(accion) {
        accion();
        titulo.current.focus();
    }

    return (
        <section id="compras" className={`seccion ${oculto ? "oculto" : ""}`}>
            <div className="seccion-cabecera">
                <div>
                    <h2 ref={titulo} tabIndex={-1}>Lista de compras</h2>
                    <p>Ingredientes de las recetas de tu plan semanal.</p>
                    <p className="compras-contador" role="status">
                        {!cargando && todos.length > 0 && `${comprados} de ${todos.length} comprados`}
                    </p>
                </div>
                {(hayOcultos || hayMarcados) && (
                    <div className="compras-acciones">
                        {hayOcultos && (
                            <button id="btnRestaurarCompras" className="btn-limpiar-compras" onClick={() => usar(onRestaurar)}>Restaurar lista</button>
                        )}
                        {hayMarcados && (
                            <button id="btnLimpiarCompras" className="btn-limpiar-compras" onClick={() => usar(onLimpiar)}>Limpiar marcados</button>
                        )}
                    </div>
                )}
            </div>
            <SelectorSemana semana={semana} actual={actual} onCambiar={onCambiarSemana} onAbrirCalendario={onAbrirCalendario} onVolver={onVolver} />
            {!cargando && todos.length > 0 && (
                <div className="compras-avance" aria-hidden="true">
                    <div style={{ width: `${(comprados / todos.length) * 100}%` }}></div>
                </div>
            )}
            <AvisoFaltantes
                texto={reintentando ? "Volviendo a cargar tus recetas…" : textoFaltantes(fallidas, "que no pudimos cargar")}
                reintentando={reintentando}
                onReintentar={onReintentar}
            />
            <AvisoFaltantes texto={textoFaltantes(noDisponibles, noDisponibles === 1 ? "que ya no está disponible" : "que ya no están disponibles")} />
            {!cargando && ingredientes.length > 0 && <ParaCuantos personas={personas} onCambiar={onCambiarPersonas} />}
            <div id="listaCompras">
                <ContenidoLista sinRecetas={sinRecetas} planVacio={planVacio} hayFaltantes={fallidas + noDisponibles > 0 || reintentando} ingredientes={ingredientes} cargando={cargando} marcadas={marcadas} faltaMas={faltaMas} onToggleCompra={onToggleCompra} onIrAlPlan={onIrAlPlan} />
            </div>
        </section>
    );
}

function textoFaltantes(cantidad, motivo) {
    if (cantidad === 0) return "";
    return `Faltan los ingredientes de ${cantidad === 1 ? "1 receta" : `${cantidad} recetas`} ${motivo}.`;
}

// En los límites los botones no se deshabilitan del todo, así no se pierde el foco del teclado
function ParaCuantos({ personas, onCambiar }) {
    const botonPaso = (paso, simbolo, etiqueta) => {
        const nuevas = personas + paso;
        const enElLimite = nuevas < 1 || nuevas > MAX_PERSONAS;
        return (
            <button type="button" className="btn-paso" aria-label={etiqueta} aria-disabled={enElLimite} onClick={() => { if (!enElLimite) onCambiar(nuevas); }}>
                {simbolo}
            </button>
        );
    };

    return (
        <div className="para-cuantos" role="group" aria-labelledby="para-cuantos-titulo">
            <div>
                <p id="para-cuantos-titulo" className="para-cuantos-titulo">
                    <i className="fa-solid fa-user-group" aria-hidden="true"></i> ¿Para cuántos comprás?
                </p>
                <p className="para-cuantos-ayuda">{personas === 1 ? "Con las porciones de tu plan" : "Vos, lo de tu plan. El resto, una porción común"}</p>
            </div>
            <div className="para-cuantos-pasos">
                {botonPaso(-1, "−", "Una persona menos")}
                <span aria-live="polite">
                    {personas}<span className="sr-only"> {personas === 1 ? "persona" : "personas"}</span>
                </span>
                {botonPaso(1, "+", "Una persona más")}
            </div>
        </div>
    );
}

// Lo simple (una banana) no va a la lista: puede haber plan y no haber nada para comprar
function textoListaVacia(sinRecetas, planVacio) {
    if (!sinRecetas) return "Ya limpiaste todos los ingredientes de tu plan.";
    return planVacio
        ? "Agregá recetas a esta semana para generar su lista de compras."
        : "La lista se arma con los ingredientes de tus recetas, y esta semana todavía no tiene ninguna.";
}

function ContenidoLista({ sinRecetas, planVacio, hayFaltantes, ingredientes, cargando, marcadas, faltaMas, onToggleCompra, onIrAlPlan }) {
    if (cargando) {
        return <div className="estado-vacio"><p>Cargando ingredientes...</p></div>;
    }

    if (ingredientes.length === 0) {
        // El aviso de arriba ya dice por qué no hay nada
        if (hayFaltantes) return null;
        return (
            <div className="estado-vacio">
                <i className="fa-solid fa-basket-shopping icono-lista-vacia"></i>
                <p>{textoListaVacia(sinRecetas, planVacio)}</p>
                {sinRecetas && <button className="btn-filtro" onClick={onIrAlPlan}>Ir al plan</button>}
            </div>
        );
    }

    // El ingrediente cambia de grupo: el foco pasa al que quedó al lado, para seguir con el teclado
    function alternar(e, ingrediente) {
        const item = e.currentTarget.closest(".item-compra");
        const vecino = item.nextElementSibling ?? item.previousElementSibling;
        onToggleCompra(ingrediente);
        requestAnimationFrame(() => {
            if (document.activeElement !== document.body) return;
            const campo = vecino?.isConnected ? vecino.querySelector("input") : document.querySelector(".lista-compras summary");
            campo?.focus({ preventScroll: true });
        });
    }

    const estaMarcado = ingrediente => marcadas.includes(ingrediente.clave);
    const lista = (items) => items.map(ingrediente => (
        <ItemCompra key={ingrediente.clave} ingrediente={ingrediente} marcado={estaMarcado(ingrediente)} faltaMas={faltaMas.includes(ingrediente.clave)} onAlternar={alternar} />
    ));
    const comprados = ingredientes.filter(estaMarcado);

    return (
        <div className="lista-compras">
            {agruparPorPasillo(ingredientes).map(grupo => {
                const pendientes = grupo.ingredientes.filter(ingrediente => !estaMarcado(ingrediente));
                const total = grupo.ingredientes.length;
                return pendientes.length > 0 && (
                    <GrupoCompras key={grupo.pasillo} titulo={grupo.pasillo} contador={`${total - pendientes.length} de ${total}`}>
                        {lista(pendientes)}
                    </GrupoCompras>
                );
            })}
            {comprados.length > 0 && (
                <GrupoCompras key="comprados" titulo="Ya comprados" contador={comprados.length} clase="comprados">
                    {lista(comprados)}
                </GrupoCompras>
            )}
        </div>
    );
}

// Empieza abierto; después el navegador recuerda si se plegó
function GrupoCompras({ titulo, contador, clase = "", children }) {
    return (
        <details open className={`grupo-compras ${clase}`}>
            <summary>
                <h3>{titulo}</h3>
                <span className="grupo-compras-contador">{contador}</span>
            </summary>
            <div>{children}</div>
        </details>
    );
}

function ItemCompra({ ingrediente, marcado, faltaMas, onAlternar }) {
    const detalle = [
        ingrediente.necesitas && `Necesitás ${ingrediente.necesitas}`,
        ...ingrediente.recetas,
    ].filter(Boolean).join(" · ");

    return (
        <label className={`item-compra ${marcado ? "comprado" : ""}`}>
            <input
                type="checkbox"
                className="check-compra"
                checked={marcado}
                onChange={(e) => onAlternar(e, ingrediente)}
            />
            <span className="item-compra-texto">
                <span className="item-compra-nombre">{ingrediente.nombre}</span>
                {faltaMas && <span className="item-compra-falta">Ahora hace falta más</span>}
                {detalle && <small>{detalle}</small>}
            </span>
            {ingrediente.comprar && <strong>{ingrediente.comprar}</strong>}
        </label>
    );
}
