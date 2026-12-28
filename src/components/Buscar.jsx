import { useRef } from "react";
import RecetaCard from "./RecetaCard.jsx";

// Están en el diccionario de búsqueda, así que se traducen al instante (api/_lib/traducir.js)
const FILTROS_RAPIDOS = ["Pollo", "Carne", "Arroz", "Cerdo", "Vegano"];

// Lo que se ve en lugar de las recetas
const FALLAS = {
    sinConexion: { icono: "fa-wifi", texto: "No tenés conexión. Revisala y probá de nuevo." },
    error: { icono: "fa-triangle-exclamation", texto: "Tenemos un problema técnico. Intentá de nuevo en unos minutos." },
};

export default function Buscar({ oculto, texto, onCambiarTexto, onBuscar, onLimpiar, mostrarSugerencias, recetas, estadoBusqueda, terminoBuscado, onReintentar, favoritos, idCargandoDetalle, accionesReceta }) {
    const campo = useRef(null);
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

    const esElegido = filtro => !mostrarSugerencias && filtro.toLowerCase() === terminoBuscado.toLowerCase();

    return (
        <section id="buscar" className={`seccion ${oculto ? "oculto" : ""}`}>
            <div className="seccion-cabecera">
                <div>
                    <h2>Buscar recetas</h2>
                    <p>Miles de recetas para tu semana.</p>
                </div>
            </div>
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
                    <p className="cantidad-resultados"><strong>{recetas.length} {recetas.length === 1 ? "receta" : "recetas"}</strong> para “{terminoBuscado}”</p>
                )}
            </div>
            {falla && <button className="btn-filtro btn-reintentar-busqueda" onClick={onReintentar}>Reintentar</button>}

            <div id="resultados">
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
        </section>
    );
}
