import { useRef, useState } from "react";
import AvisoRevisar from "./AvisoRevisar.jsx";
import AyudaIngrediente from "./AyudaIngrediente.jsx";
import Modal from "./Modal.jsx";
import OpcionFiltro from "./OpcionFiltro.jsx";
import OpcionesAlergias from "./OpcionesAlergias.jsx";
import { alternarAlergia, esOtra, LARGO_INGREDIENTE, ordenarAlergias } from "../lib/alergias.js";
import { conMayuscula } from "../lib/textos.js";
import { agregarIngrediente, COMIDAS, conAlergias, DIETAS, MAXIMO_INGREDIENTES, nombreTiempo, repartirAlergias, TIEMPOS } from "../lib/filtros.js";

// Filtros de esta búsqueda. Se aplican con "Ver recetas"; con la × queda todo como estaba.
// `sinCuenta`: todavía no se pueden guardar las alergias en Mi progreso
export default function ModalFiltros({ filtros, propias, sinCuenta, onAplicar, onCerrar }) {
    return (
        <Modal id="modal-filtros" abierto onCerrar={onCerrar} idTitulo="titulo-filtros" idBotonCerrar="btnCerrarFiltros">
            <FormularioFiltros filtros={filtros} propias={propias} sinCuenta={sinCuenta} onAplicar={onAplicar} />
        </Modal>
    );
}

function FormularioFiltros({ filtros, propias, sinCuenta, onAplicar }) {
    const [elegidos, setElegidos] = useState(filtros);
    const [texto, setTexto] = useState("");
    const campo = useRef(null);
    const { ingredientes } = elegidos;
    const { aplicadas } = repartirAlergias(elegidos, propias);
    const completo = ingredientes.length >= MAXIMO_INGREDIENTES;

    function agregar(e) {
        e.preventDefault();
        setElegidos({ ...elegidos, ingredientes: agregarIngrediente(ingredientes, texto) });
        setTexto("");
        campo.current.focus();
    }

    function sacar(ingrediente) {
        setElegidos({ ...elegidos, ingredientes: ingredientes.filter(otro => otro !== ingrediente) });
        // El botón desaparece
        campo.current.focus();
    }

    // Se elige una sola; tocarla de nuevo la saca
    const opcion = (filtro, valor, nombre) => (
        <OpcionFiltro key={valor} elegida={elegidos[filtro] === valor} onClick={() => setElegidos({ ...elegidos, [filtro]: elegidos[filtro] === valor ? null : valor })}>{nombre}</OpcionFiltro>
    );

    // Lo escrito sin tocar "Agregar" también cuenta
    const aplicar = () => onAplicar({ ...elegidos, ingredientes: agregarIngrediente(ingredientes, texto) });

    return (
        <>
            <h3 id="titulo-filtros">Filtros</h3>

            <h4 id="titulo-filtro-tiempo">Tiempo</h4>
            <div className="opciones-filtro" role="group" aria-labelledby="titulo-filtro-tiempo">
                {TIEMPOS.map(minutos => opcion("tiempo", minutos, nombreTiempo(minutos)))}
            </div>

            <h4 id="titulo-filtro-comida">Comida</h4>
            <div className="opciones-filtro" role="group" aria-labelledby="titulo-filtro-comida">
                {COMIDAS.map(({ valor, nombre }) => opcion("comida", valor, nombre))}
            </div>

            <form className="filtros-ingrediente" onSubmit={agregar}>
                <label htmlFor="ingrediente-excluido">Ingredientes que no querés</label>
                <div>
                    <input
                        ref={campo}
                        id="ingrediente-excluido"
                        type="text"
                        placeholder="Ej.: cebolla"
                        maxLength={LARGO_INGREDIENTE}
                        autoComplete="off"
                        enterKeyHint="done"
                        value={texto}
                        aria-describedby={completo ? "ingredientes-completos" : "ayuda-ingrediente"}
                        onChange={e => setTexto(e.target.value)}
                    />
                    <button type="submit" className="btn-filtro">Agregar</button>
                </div>
                {completo
                    ? <p id="ingredientes-completos" className="filtros-ayuda">Podés sacar hasta {MAXIMO_INGREDIENTES} ingredientes.</p>
                    : <AyudaIngrediente id="ayuda-ingrediente" />}
            </form>
            {ingredientes.length > 0 && (
                <div className="filtros-elegidos">
                    {ingredientes.map(ingrediente => (
                        <button key={ingrediente} type="button" className="filtro-elegido" aria-label={`Sacar el filtro: sin ${ingrediente}`} onClick={() => sacar(ingrediente)}>
                            {conMayuscula(ingrediente)} <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                        </button>
                    ))}
                </div>
            )}

            <h4 id="titulo-filtro-dieta">Dieta</h4>
            <div className="opciones-filtro" role="group" aria-labelledby="titulo-filtro-dieta">
                {DIETAS.map(({ valor, nombre }) => opcion("dieta", valor, nombre))}
            </div>

            <h4 id="titulo-filtro-alergias">Alergias</h4>
            <p className="filtros-ayuda">
                {propias.length > 0
                    ? "¿Cocinás para otra persona? Cambialas acá: las tuyas quedan guardadas."
                    : sinCuenta
                        ? "Valen para esta búsqueda. Con una cuenta, las tuyas se aplican siempre."
                        : "Valen para esta búsqueda. Para que se apliquen siempre, cargalas en Mi progreso."}
            </p>
            <OpcionesAlergias
                idTitulo="titulo-filtro-alergias"
                elegidas={aplicadas}
                otras={ordenarAlergias([...propias, ...aplicadas]).filter(esOtra)}
                onAlternar={valor => setElegidos(conAlergias(elegidos, alternarAlergia(aplicadas, valor), propias))}
            />
            <AvisoRevisar />
            <div className="ventana-pie">
                <button type="button" className="btn-principal" onClick={aplicar}>Ver recetas</button>
            </div>
        </>
    );
}
