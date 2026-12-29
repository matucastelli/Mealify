import { useRef } from "react";
import DestinoElegido from "./DestinoElegido.jsx";
import FranjaAlergias from "./FranjaAlergias.jsx";
import RecetaCard from "./RecetaCard.jsx";
import { nombrarAlergias } from "../lib/alergias.js";

export default function Favoritos({ oculto, favoritos, alergias, destino, onCancelarDestino, idCargandoDetalle, accionesReceta, onQuitar, onIrABuscar }) {
    const lista = useRef(null);
    const titulo = useRef(null);

    // Espera a que se dibuje el cambio. Va a "Ver receta" y no a la ★: con Enter otra vez se
    // sacaría también la siguiente
    function enfocar(elegirTarjeta) {
        requestAnimationFrame(() => {
            const tarjetas = [...lista.current?.querySelectorAll(".receta-card") ?? []];
            const boton = elegirTarjeta(tarjetas)?.querySelector(".btn-ver-receta") ?? document.getElementById("btn-ir-buscar");
            boton?.focus();
        });
    }

    // La tarjeta desaparece: el foco pasa a la siguiente (o a la última que quede). Al deshacer,
    // la receta vuelve al final
    function quitar(receta, indice) {
        onQuitar(receta, () => enfocar(tarjetas => tarjetas.at(-1)));
        enfocar(tarjetas => tarjetas[indice] ?? tarjetas.at(-1));
    }

    return (
        <section id="favoritos" className={`seccion ${oculto ? "oculto" : ""}`}>
            <div className="seccion-cabecera">
                <div>
                    <h2 ref={titulo} tabIndex={-1}>Mis favoritos</h2>
                    <p>Tus recetas guardadas, listas para planificar.</p>
                </div>
            </div>
            {/* El botón desaparece: el foco pasa al título */}
            <DestinoElegido destino={destino} onCancelar={() => { onCancelarDestino(); titulo.current.focus(); }} />
            {alergias.length > 0 && favoritos.length > 0 && (
                <FranjaAlergias alerta>Acá no filtramos por tus alergias ({nombrarAlergias(alergias)}). Revisá los ingredientes de cada receta.</FranjaAlergias>
            )}
            <div id="listaFavoritos" ref={lista}>
                {favoritos.length === 0 ? (
                    <div className="estado-vacio">
                        <i className="fa-regular fa-star icono-lista-vacia"></i>
                        <p>Aún no guardaste ninguna receta.</p>
                        <button className="btn-filtro" id="btn-ir-buscar" onClick={onIrABuscar}>Explorar recetas</button>
                    </div>
                ) : (
                    favoritos.map((receta, i) => (
                        <RecetaCard key={receta.id} receta={receta} esFavorito cargandoDetalle={idCargandoDetalle === receta.id} {...accionesReceta} onToggleFavorito={() => quitar(receta, i)} />
                    ))
                )}
            </div>
        </section>
    );
}
