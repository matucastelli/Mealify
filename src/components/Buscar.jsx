import { useRef } from "react";
import DestinoElegido from "./DestinoElegido.jsx";
import FranjaAlergias from "./FranjaAlergias.jsx";
import RecetaCard from "./RecetaCard.jsx";
import { nombrarAlergias, sinAlergias } from "../lib/alergias.js";
import { conAlergias, filtrosElegidos, repartirAlergias } from "../lib/filtros.js";
import { formatearNumero } from "../lib/macros.js";
import { FRANJAS } from "../lib/constantes.js";
import { MAXIMO_BUSQUEDA } from "../lib/ruta.js";

// Están en el diccionario de búsqueda, así que se traducen al instante (api/_lib/traducir.js)
const FILTROS_RAPIDOS = ["Pollo", "Carne", "Arroz", "Cerdo", "Vegano"];
// Cuando no se encontró nada
const SUGERENCIAS = ["Pasta", "Ensalada", "Sopa"];

// Lo que se ve en lugar de las recetas
const FALLAS = {
    sinConexion: { icono: "fa-wifi-tachado", texto: "No tenés conexión. Revisala y probá de nuevo." },
    error: { icono: "fa-triangle-exclamation", texto: "Tenemos un problema técnico. Intentá de nuevo en unos minutos." },
};

// `busqueda` es lo que se ve (ver useBusqueda) y `termino`, lo que se buscó. `alergias` son las propias; `filtros`, los
// de esta búsqueda (ver filtros.js), y `eleccion`, la comida del plan para la que se elige (ver DestinoElegido)
export default function Buscar({ oculto, texto, onCambiarTexto, onBuscar, busqueda, termino, filtros, alergias, onAbrirFiltros, onCambiarFiltros, eleccion, favoritos, idCargandoDetalle, accionesReceta }) {
    const campo = useRef(null);
    const resultados = useRef(null);
    const botonFiltros = useRef(null);
    const { inicial, estado, recetas, total, cargandoMas } = busqueda;
    const falla = FALLAS[estado];
    const { aplicadas, propias, ignoradas } = repartirAlergias(filtros, alergias);
    const elegidos = filtrosElegidos(filtros, alergias);
    const paraQue = termino ? `“${termino}”` : FRANJAS.find(franja => franja.valor === eleccion.destino?.franja)?.conArticulo;
    const queSeBusco = [paraQue && `para ${paraQue}`, elegidos.length > 0 && "con tus filtros"].filter(Boolean).join(" ");

    function buscarConFiltro(e, palabra) {
        // El último filtro puede estar a medias, en el borde de la fila
        e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
        onBuscar(palabra);
    }

    // El botón que se tocó desaparece
    function cambiarFiltros(nuevos) {
        onCambiarFiltros(nuevos);
        botonFiltros.current.focus();
    }

    function limpiar() {
        // Si no se buscó ese texto, lo que se ve sigue siendo lo mismo
        if (termino === "") onCambiarTexto("");
        else onBuscar("");
        campo.current.focus();
    }

    // El foco sigue en la primera de las recetas nuevas
    async function verMas() {
        const cantidad = recetas.length;
        if (!await busqueda.verMas()) return;
        requestAnimationFrame(() => resultados.current?.querySelectorAll(".receta-abrir")[cantidad]?.focus({ preventScroll: true }));
    }

    // Con filtros, lo que hay que cambiar son los filtros
    const seSugiere = estado === "listo" && recetas.length === 0 && elegidos.length === 0;

    const esElegido = filtro => filtro.toLowerCase() === termino.toLowerCase();

    return (
        <section id="buscar" className={`seccion ${oculto ? "oculto" : ""}`}>
            <div className="seccion-cabecera">
                <div>
                    <h2 tabIndex={-1}>Buscar recetas</h2>
                    <p>Miles de recetas para tu semana.</p>
                </div>
            </div>
            <DestinoElegido {...eleccion} />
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
                    maxLength={MAXIMO_BUSQUEDA}
                    autoComplete="off"
                    value={texto}
                    onChange={(e) => onCambiarTexto(e.target.value)}
                />
                {(texto !== "" || termino !== "") && (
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

            {inicial && <p className="pregunta-inicio">¿Qué tenés ganas de cocinar hoy?</p>}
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
                {estado === "buscando" ? (
                    <div className="estado-vacio">
                        <p>Buscando recetas...</p>
                    </div>
                ) : falla ? (
                    <div className="estado-vacio">
                        <i className={`fa-solid ${falla.icono} icono-lista-vacia`} aria-hidden="true"></i>
                        <p>{falla.texto}</p>
                    </div>
                ) : estado === "listo" && recetas.length === 0 ? (
                    <div className="estado-vacio">
                        <i className="fa-solid fa-magnifying-glass icono-lista-vacia" aria-hidden="true"></i>
                        <p>No encontramos recetas {queSeBusco}. {elegidos.length > 0 ? "Probá sacando alguno." : "Probá con otra palabra o con una de estas:"}</p>
                    </div>
                ) : estado === "listo" && (
                    <p className="cantidad-resultados"><strong>{formatearNumero(total)} {total === 1 ? "receta" : "recetas"}</strong> {queSeBusco}</p>
                )}
            </div>
            {seSugiere && (
                <div className="busquedas-sugeridas">
                    {SUGERENCIAS.filter(palabra => !esElegido(palabra)).map(palabra => (
                        <button key={palabra} type="button" className="btn-filtro" onClick={() => { onBuscar(palabra); campo.current.focus({ preventScroll: true }); }}>{palabra}</button>
                    ))}
                </div>
            )}
            {falla && <button className="btn-filtro btn-reintentar-busqueda" onClick={busqueda.reintentar}>Reintentar</button>}

            <div id="resultados" ref={resultados}>
                {estado !== "buscando" && recetas.map(receta => (
                    <RecetaCard
                        key={receta.id}
                        receta={receta}
                        esFavorito={favoritos.some(fav => fav.id === receta.id)}
                        cargandoDetalle={idCargandoDetalle === receta.id}
                        {...accionesReceta}
                    />
                ))}
            </div>
            {estado === "listo" && recetas.length > 0 && recetas.length < total && (
                <button className="btn-filtro btn-ver-mas" aria-busy={cargandoMas} onClick={verMas}>
                    {cargandoMas ? "Cargando…" : "Ver más recetas"}
                </button>
            )}
        </section>
    );
}
