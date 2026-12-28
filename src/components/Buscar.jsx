import { useRef } from "react";
import RecetaCard from "./RecetaCard.jsx";
import { describirFranja } from "../lib/constantes.js";
import { formatearNumero } from "../lib/macros.js";

// Están en el diccionario de búsqueda, así que se traducen al instante (api/_lib/traducir.js)
const FILTROS_RAPIDOS = ["Pollo", "Carne", "Arroz", "Cerdo", "Vegano"];

// Lo que se ve en lugar de las recetas
const FALLAS = {
    sinConexion: { icono: "fa-wifi", texto: "No tenés conexión. Revisala y probá de nuevo." },
    error: { icono: "fa-triangle-exclamation", texto: "Tenemos un problema técnico. Intentá de nuevo en unos minutos." },
};

// `destino` es la comida del plan para la que se está eligiendo ({ dia, franja }), o null
export default function Buscar({ oculto, texto, onCambiarTexto, onBuscar, onLimpiar, mostrarSugerencias, recetas, estadoBusqueda, terminoBuscado, total, cargandoMas, onVerMas, destino, onCancelarDestino, onReintentar, favoritos, idCargandoDetalle, accionesReceta }) {
    const campo = useRef(null);
    const resultados = useRef(null);
    const falla = FALLAS[estadoBusqueda];

    function buscarConFiltro(e, termino) {
        // El último filtro puede estar a medias, en el borde de la fila
        e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
        onCambiarTexto(termino);
        onBuscar(termino);
    }

    function limpiar() {
        // Si todavía no se buscó, las recetas del principio siguen ahí
        if (mostrarSugerencias) onCambiarTexto("");
        else onLimpiar();
        campo.current.focus();
    }

    // El foco sigue en la primera de las recetas nuevas
    async function verMas() {
        const cantidad = recetas.length;
        if (!await onVerMas()) return;
        requestAnimationFrame(() => resultados.current?.querySelectorAll(".btn-ver-receta")[cantidad]?.focus({ preventScroll: true }));
    }

    const esElegido = filtro => !mostrarSugerencias && filtro.toLowerCase() === terminoBuscado.toLowerCase();

    return (
        <section id="buscar" className={`seccion ${oculto ? "oculto" : ""}`}>
            <div className="seccion-cabecera">
                <div>
                    <h2>Buscar recetas</h2>
                    <p>Miles de recetas para tu semana.</p>
                </div>
            </div>
            {destino && (
                <div className="buscar-destino">
                    <p><i className="fa-solid fa-calendar-week" aria-hidden="true"></i> Eligiendo para <strong>{describirFranja(destino.dia, destino.franja)}</strong></p>
                    <button type="button" className="btn-link" onClick={() => { onCancelarDestino(); campo.current.focus(); }}>Cancelar</button>
                </div>
            )}
            <form role="search" className="buscador-wrapper" onSubmit={e => { e.preventDefault(); onBuscar(texto); }}>
                <label htmlFor="buscador" className="sr-only">Buscar receta</label>
                <i className="fa-solid fa-magnifying-glass icono-buscar" aria-hidden="true"></i>
                <input
                    ref={campo}
                    type="search"
                    id="buscador"
                    placeholder="Buscar receta..."
                    enterKeyHint="search"
                    autoComplete="off"
                    value={texto}
                    onChange={(e) => onCambiarTexto(e.target.value)}
                />
                {(texto !== "" || !mostrarSugerencias) && (
                    <button type="button" className="btn-limpiar-busqueda" aria-label="Limpiar la búsqueda" onClick={limpiar}>
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                )}
            </form>

            {mostrarSugerencias && <p className="pregunta-inicio">¿Qué tenés ganas de cocinar hoy?</p>}
            <div className="filtros-rapidos">
                {FILTROS_RAPIDOS.map(filtro => (
                    <button
                        key={filtro}
                        className={`btn-filtro ${esElegido(filtro) ? "elegido" : ""}`}
                        aria-current={esElegido(filtro) ? "true" : undefined}
                        onClick={e => buscarConFiltro(e, filtro)}
                    >
                        {filtro}
                    </button>
                ))}
            </div>

            {/* Siempre está, para que los lectores de pantalla anuncien lo que cambia adentro */}
            <div role="status">
                {estadoBusqueda === "buscando" ? (
                    <div className="estado-vacio">
                        <p>Buscando recetas...</p>
                    </div>
                ) : falla ? (
                    <div className="estado-vacio">
                        <i className={`fa-solid ${falla.icono} icono-lista-vacia`} aria-hidden="true"></i>
                        <p>{falla.texto}</p>
                    </div>
                ) : estadoBusqueda === "listo" && recetas.length === 0 ? (
                    <div className="estado-vacio">
                        <i className="fa-solid fa-magnifying-glass icono-lista-vacia" aria-hidden="true"></i>
                        <p>No encontramos recetas para “{terminoBuscado}”. Probá con otra palabra o con un filtro.</p>
                    </div>
                ) : estadoBusqueda === "listo" && (
                    <p className="cantidad-resultados"><strong>{formatearNumero(total)} {total === 1 ? "receta" : "recetas"}</strong> para “{terminoBuscado}”</p>
                )}
            </div>
            {falla && <button className="btn-filtro btn-reintentar-busqueda" onClick={onReintentar}>Reintentar</button>}

            <div id="resultados" ref={resultados}>
                {estadoBusqueda !== "buscando" && recetas.map(receta => (
                    <RecetaCard
                        key={receta.id}
                        receta={receta}
                        esFavorito={favoritos.some(fav => fav.id === receta.id)}
                        cargandoDetalle={idCargandoDetalle === receta.id}
                        {...accionesReceta}
                    />
                ))}
            </div>
            {estadoBusqueda === "listo" && recetas.length > 0 && recetas.length < total && (
                <button className="btn-filtro btn-ver-mas" aria-busy={cargandoMas} onClick={verMas}>
                    {cargandoMas ? "Cargando…" : "Ver más recetas"}
                </button>
            )}
        </section>
    );
}
