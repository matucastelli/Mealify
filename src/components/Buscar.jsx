import { useRef } from "react";
import DestinoElegido from "./DestinoElegido.jsx";
import FranjaAlergias from "./FranjaAlergias.jsx";
import RecetaCard from "./RecetaCard.jsx";
import { nombrarAlergias, sinAlergias } from "../lib/alergias.js";
import { conAlergias, filtrosElegidos, repartirAlergias } from "../lib/filtros.js";
import { formatearNumero } from "../lib/macros.js";

// Están en el diccionario de búsqueda, así que se traducen al instante (api/_lib/traducir.js)
const FILTROS_RAPIDOS = ["Pollo", "Carne", "Arroz", "Cerdo", "Vegano"];

// Lo que se ve en lugar de las recetas
const FALLAS = {
    sinConexion: { icono: "fa-wifi", texto: "No tenés conexión. Revisala y probá de nuevo." },
    error: { icono: "fa-triangle-exclamation", texto: "Tenemos un problema técnico. Intentá de nuevo en unos minutos." },
};

// `destino` es la comida del plan para la que se está eligiendo ({ dia, franja }), o null. `alergias` son las
// propias, y `filtros`, los de esta búsqueda (ver filtros.js)
export default function Buscar({ oculto, texto, onCambiarTexto, onBuscar, onLimpiar, mostrarSugerencias, recetas, estadoBusqueda, terminoBuscado, total, cargandoMas, onVerMas, filtros, alergias, onAbrirFiltros, onCambiarFiltros, destino, onCancelarDestino, onReintentar, favoritos, idCargandoDetalle, accionesReceta }) {
    const campo = useRef(null);
    const resultados = useRef(null);
    const botonFiltros = useRef(null);
    const falla = FALLAS[estadoBusqueda];
    const { aplicadas, propias, ignoradas } = repartirAlergias(filtros, alergias);
    const elegidos = filtrosElegidos(filtros, alergias);
    const queSeBusco = [terminoBuscado && `para “${terminoBuscado}”`, elegidos.length > 0 && "con tus filtros"].filter(Boolean).join(" ");

    function buscarConFiltro(e, termino) {
        // El último filtro puede estar a medias, en el borde de la fila
        e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
        onCambiarTexto(termino);
        onBuscar(termino);
    }

    // El botón que se tocó desaparece
    function cambiarFiltros(nuevos) {
        onCambiarFiltros(nuevos);
        botonFiltros.current.focus();
    }

    function limpiar() {
        // Si no se buscó ese texto, lo que se ve sigue siendo lo mismo
        if (mostrarSugerencias || terminoBuscado === "") onCambiarTexto("");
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
                    <h2 tabIndex={-1}>Buscar recetas</h2>
                    <p>Miles de recetas para tu semana.</p>
                </div>
            </div>
            <DestinoElegido destino={destino} onCancelar={() => { onCancelarDestino(); campo.current.focus(); }} />
            <div className="buscador-fila">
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
                {(texto !== "" || terminoBuscado !== "") && (
                    <button type="button" className="btn-limpiar-busqueda" aria-label="Limpiar la búsqueda" onClick={limpiar}>
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                )}
            </form>
            <button ref={botonFiltros} type="button" className="btn-filtro btn-filtros" aria-haspopup="dialog" onClick={onAbrirFiltros}>
                <i className="fa-solid fa-sliders" aria-hidden="true"></i> Filtros
                {elegidos.length > 0 && <span className="filtros-cantidad">{elegidos.length}<span className="sr-only"> {elegidos.length === 1 ? "elegido" : "elegidos"}</span></span>}
            </button>
            </div>

            {propias.length > 0 && <FranjaAlergias>{sinAlergias(propias)}, por tus alergias. Igual, revisá los ingredientes.</FranjaAlergias>}
            {ignoradas.length > 0 && (
                <FranjaAlergias alerta>
                    Esta búsqueda no tiene en cuenta tus alergias: {nombrarAlergias(ignoradas)}.
                    <button type="button" className="btn-link" onClick={() => cambiarFiltros(conAlergias(filtros, [...aplicadas, ...ignoradas], alergias))}>Volver a ponerlas</button>
                </FranjaAlergias>
            )}
            {elegidos.length > 0 && (
                <div className="filtros-elegidos">
                    {elegidos.map(({ clave, texto, sinEsto }) => (
                        <button key={clave} type="button" className="filtro-elegido" aria-label={`Sacar el filtro: ${texto}`} onClick={() => cambiarFiltros(sinEsto)}>
                            {texto} <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                        </button>
                    ))}
                </div>
            )}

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
                        <p>No encontramos recetas {queSeBusco}. {elegidos.length > 0 ? "Probá sacando alguno." : "Probá con otra palabra."}</p>
                    </div>
                ) : estadoBusqueda === "listo" && (
                    <p className="cantidad-resultados"><strong>{formatearNumero(total)} {total === 1 ? "receta" : "recetas"}</strong> {queSeBusco}</p>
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
