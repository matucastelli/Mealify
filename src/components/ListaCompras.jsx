import { agruparPorPasillo } from "../lib/listaCompras.js";
import { MAX_PERSONAS } from "../lib/constantes.js";
import AvisoFaltantes from "./AvisoFaltantes.jsx";

// `fallidas` son las recetas del plan que no se pudieron traer y `noDisponibles` las que ya no existen:
// sus ingredientes faltan en la lista, y hay que decirlo
export default function ListaCompras({ oculto, planVacio, ingredientes, cargando, fallidas, noDisponibles, reintentando, onReintentar, marcadas, personas, hayOcultas, onCambiarPersonas, onToggleCompra, onLimpiar, onRestaurar }) {
    const comprados = ingredientes.filter(ingrediente => marcadas.includes(ingrediente.clave)).length;

    return (
        <section id="compras" className={`seccion ${oculto ? "oculto" : ""}`}>
            <div className="seccion-cabecera">
                <div>
                    <h2 tabIndex={-1}>Lista de compras</h2>
                    <p>Ingredientes de las recetas de tu plan semanal.</p>
                    {!cargando && ingredientes.length > 0 && (
                        <p className="compras-contador">{comprados} de {ingredientes.length} comprados</p>
                    )}
                </div>
                <div className="compras-acciones">
                    {hayOcultas && (
                        <button id="btnRestaurarCompras" className="btn-limpiar-compras" onClick={onRestaurar}>Restaurar lista</button>
                    )}
                    <button id="btnLimpiarCompras" className="btn-limpiar-compras" onClick={onLimpiar}>Limpiar marcados</button>
                </div>
            </div>
            <AvisoFaltantes
                texto={reintentando ? "Volviendo a cargar tus recetas…" : textoFaltantes(fallidas, "que no pudimos cargar")}
                reintentando={reintentando}
                onReintentar={onReintentar}
            />
            <AvisoFaltantes texto={textoFaltantes(noDisponibles, noDisponibles === 1 ? "que ya no está disponible" : "que ya no están disponibles")} />
            {!cargando && ingredientes.length > 0 && <CocinoPara personas={personas} onCambiar={onCambiarPersonas} />}
            <div id="listaCompras">
                <ContenidoLista planVacio={planVacio} hayFaltantes={fallidas + noDisponibles > 0 || reintentando} ingredientes={ingredientes} cargando={cargando} marcadas={marcadas} onToggleCompra={onToggleCompra} />
            </div>
        </section>
    );
}

function textoFaltantes(cantidad, motivo) {
    if (cantidad === 0) return "";
    return `Faltan los ingredientes de ${cantidad === 1 ? "1 receta" : `${cantidad} recetas`} ${motivo}.`;
}

// En los límites los botones no se deshabilitan del todo, así no se pierde el foco del teclado
function CocinoPara({ personas, onCambiar }) {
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
        <div className="cocino-para">
            <div>
                <p className="cocino-para-titulo" aria-live="polite">
                    <i className="fa-solid fa-user-group" aria-hidden="true"></i> Cocino para {personas} {personas === 1 ? "persona" : "personas"}
                </p>
                <p className="cocino-para-ayuda">Una porción de cada receta por persona</p>
            </div>
            <div className="cocino-para-pasos">
                {botonPaso(-1, "−", "Una persona menos")}
                <span aria-hidden="true">{personas}</span>
                {botonPaso(1, "+", "Una persona más")}
            </div>
        </div>
    );
}

function ContenidoLista({ planVacio, hayFaltantes, ingredientes, cargando, marcadas, onToggleCompra }) {
    if (cargando) {
        return <div className="estado-vacio"><p>Cargando ingredientes...</p></div>;
    }

    if (ingredientes.length === 0) {
        // El aviso de arriba ya dice por qué no hay nada
        if (hayFaltantes) return null;
        return (
            <div className="estado-vacio">
                <i className="fa-solid fa-basket-shopping icono-lista-vacia"></i>
                <p>{planVacio ? "Agregá recetas al plan para generar tu lista de compras." : "Ya limpiaste todos los ingredientes de tu plan."}</p>
            </div>
        );
    }

    return (
        <div className="lista-compras">
            {agruparPorPasillo(ingredientes).map(grupo => {
                const compradosGrupo = grupo.ingredientes.filter(ingrediente => marcadas.includes(ingrediente.clave)).length;
                return (
                    <section key={grupo.pasillo} className="grupo-compras">
                        <h3>
                            {grupo.pasillo}
                            <span className="grupo-compras-contador">{compradosGrupo}/{grupo.ingredientes.length}</span>
                        </h3>
                        {grupo.ingredientes.map(ingrediente => (
                            <ItemCompra
                                key={ingrediente.clave}
                                ingrediente={ingrediente}
                                marcado={marcadas.includes(ingrediente.clave)}
                                onToggleCompra={onToggleCompra}
                            />
                        ))}
                    </section>
                );
            })}
        </div>
    );
}

function ItemCompra({ ingrediente, marcado, onToggleCompra }) {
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
                onChange={() => onToggleCompra(ingrediente.clave)}
            />
            <span className="item-compra-texto">
                <span className="item-compra-nombre">{ingrediente.nombre}</span>
                {detalle && <small>{detalle}</small>}
            </span>
            {ingrediente.comprar && <strong>{ingrediente.comprar}</strong>}
        </label>
    );
}
