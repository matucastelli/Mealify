import { useEffect, useRef, useState } from "react";
import { useEsMovil } from "../hooks/useEsMovil.js";
import { agruparPorPasillo, PASILLO_PROPIO, separarDespensa, textoParaCompartir } from "../lib/listaCompras.js";
import { MAX_PERSONAS } from "../lib/constantes.js";
import { rangoDeSemana } from "../lib/semana.js";
import { getPasillosPlegados, guardarPasillosPlegados, MAXIMO_NOMBRE_PROPIO } from "../lib/storage.js";
import AvisoFaltantes from "./AvisoFaltantes.jsx";
import ComoFunciona from "./ComoFunciona.jsx";
import { FranjaSinFiltrar } from "./FranjaAlergias.jsx";
import SelectorSemana from "./SelectorSemana.jsx";

// Es la de la semana que se ve, la misma que en el plan.
// `fallidas` son las recetas del plan que no se pudieron traer y `noDisponibles` las que ya no existen:
// sus ingredientes faltan en la lista, y hay que decirlo.
// `ingredientes` son todos los del plan y, al final, lo agregado a mano (`esPropio`). Los limpiados (`ocultas`) no se listan, pero cuentan como
// comprados: así el avance no se pierde. `faltaMas` son los que se habían comprado y ya no alcanzan.
// El aceite, la sal y las especias van aparte ("Seguro ya tenés") y no cuentan, salvo los de `faltan`.
// Con `ejemplo` (sin cuenta) no se cambia de semana ni se guardan los pasillos plegados
export default function ListaCompras({ ejemplo = false, alergias = [], oculto, semana, actual, onCambiarSemana, onAbrirCalendario, onVolver, sinRecetas, planVacio, ingredientes: todos, cargando, fallidas, noDisponibles, reintentando, onReintentar, marcadas, ocultas, faltan, faltaMas, personas, onCambiarPersonas, onMeFalta, onToggleCompra, onAgregar, onQuitar, onCompartir, onLimpiar, onRestaurar, onIrAlPlan }) {
    const titulo = useRef(null);
    const { despensa, paraComprar } = separarDespensa(todos, { marcadas, ocultas, faltan });
    const ingredientes = paraComprar.filter(ingrediente => !ocultas.includes(ingrediente.clave));
    const limpiados = paraComprar.length - ingredientes.length;

    const pendientes = ingredientes.filter(ingrediente => !marcadas.includes(ingrediente.clave));
    const comprados = paraComprar.length - pendientes.length;
    const sinCargar = textoFaltantes(fallidas, "que no pudimos cargar");
    const sinExistir = textoFaltantes(noDisponibles, noDisponibles === 1 ? "que ya no está disponible" : "que ya no están disponibles");
    const avisoFaltan = [sinCargar, sinExistir].filter(Boolean).join(" ");
    const hayDeRecetas = todos.some(({ esPropio }) => !esPropio);

    // El botón que se tocó desaparece: el foco pasa a lo que quedó en su lugar, sin mover la lista
    function usar(accion, siguiente) {
        accion();
        requestAnimationFrame(() => (document.querySelector(siguiente) ?? titulo.current).focus({ preventScroll: true }));
    }

    return (
        <section id="compras" className={`seccion ${oculto ? "oculto" : ""}`}>
            <div className="seccion-cabecera">
                <div>
                    <h2 ref={titulo} tabIndex={-1}>Compras</h2>
                    <ComoFunciona />
                </div>
                {!cargando && pendientes.length > 0 && (
                    <button type="button" className="btn-secundario btn-compartir" onClick={() => onCompartir(textoParaCompartir(semana, pendientes, avisoFaltan))}>
                        <i className="fa-solid fa-compartir" aria-hidden="true"></i> Compartir
                    </button>
                )}
            </div>
            {!ejemplo && <SelectorSemana semana={semana} actual={actual} onCambiar={onCambiarSemana} onAbrirCalendario={onAbrirCalendario} onVolver={onVolver} />}
            {/* Mientras carga, cada cosa ya ocupa su lugar: así nada se corre al llegar la lista */}
            <div className={`compras-avance ${cargando || paraComprar.length > 0 ? "" : "sin-nada"}`}>
                <div aria-hidden="true">
                    <div style={{ width: cargando || paraComprar.length === 0 ? 0 : `${(comprados / paraComprar.length) * 100}%` }}></div>
                </div>
                <p role="status">
                    {!cargando && paraComprar.length > 0 && <>{comprados} de {paraComprar.length}<span className="sr-only"> comprados</span></>}
                </p>
            </div>
            {(cargando || hayDeRecetas) && <FranjaSinFiltrar alergias={alergias}>Revisá la lista antes de comprar.</FranjaSinFiltrar>}
            <AvisoFaltantes
                texto={reintentando ? "Volviendo a cargar tus recetas…" : sinCargar}
                reintentando={reintentando}
                onReintentar={onReintentar}
            />
            <AvisoFaltantes texto={sinExistir} />
            {(cargando || hayDeRecetas) && <ParaCuantos personas={personas} onCambiar={onCambiarPersonas} />}
            <div id="listaCompras" aria-busy={cargando}>
                {cargando && <div className="lista-compras"><div className="despensa por-llegar"></div></div>}
                {!cargando && despensa.length > 0 && (
                    <div className="lista-compras">
                        <SeguroYaTenes ingredientes={despensa} onMeFalta={onMeFalta} alQuedarVacio={() => titulo.current.focus({ preventScroll: true })} />
                    </div>
                )}
                <ContenidoLista key={semana} ejemplo={ejemplo} semana={semana} actual={actual} soloDespensa={paraComprar.length === 0 && despensa.length > 0} onLimpiar={() => usar(onLimpiar, "#btnRestaurarCompras")} sinRecetas={sinRecetas} planVacio={planVacio} hayFaltantes={fallidas + noDisponibles > 0 || reintentando} ingredientes={ingredientes} cargando={cargando} marcadas={marcadas} faltaMas={faltaMas} onToggleCompra={onToggleCompra} onAgregar={onAgregar} onQuitar={onQuitar} todoComprado={paraComprar.length > 0 && pendientes.length === 0} onIrAlPlan={onIrAlPlan} />
                {!cargando && limpiados > 0 && (
                    <div className="compras-limpiados">
                        <p>{limpiados === 1 ? "Limpiaste 1 cosa" : `Limpiaste ${limpiados} cosas`}</p>
                        <button id="btnRestaurarCompras" className="btn-limpiar-compras" onClick={() => usar(onRestaurar, ".comprados summary")}>Restaurar lista</button>
                    </div>
                )}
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
            <i className="fa-solid fa-user-group" aria-hidden="true"></i>
            <p id="para-cuantos-titulo" className="para-cuantos-titulo">¿Para cuántos?</p>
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
    if (!sinRecetas) return "Las recetas de esta semana no tienen nada para comprar.";
    return planVacio
        ? "Agregá recetas a esta semana para generar su lista de compras."
        : "La lista se arma con los ingredientes de tus recetas, y esta semana todavía no tiene ninguna.";
}

// Un renglón que se abre para revisar. Lo que falta pasa a su pasillo
function SeguroYaTenes({ ingredientes, onMeFalta, alQuedarVacio }) {
    // El ingrediente se va: el foco pasa al que quedó en su lugar
    function sumar(e, ingrediente) {
        const item = e.currentTarget.closest(".item-despensa");
        const vecino = item.nextElementSibling ?? item.previousElementSibling;
        onMeFalta(ingrediente);
        requestAnimationFrame(() => {
            if (vecino?.isConnected) vecino.querySelector("button").focus({ preventScroll: true });
            else alQuedarVacio();
        });
    }

    return (
        <details className="despensa">
            <summary>
                <i className="fa-solid fa-jar" aria-hidden="true"></i>
                <div className="despensa-texto">
                    <h3>Seguro ya tenés · {ingredientes.length}</h3>
                    <small className="despensa-ayuda">No se cuentan. Si te falta algo, tocalo.</small>
                </div>
                <span className="despensa-abrir" aria-hidden="true"></span>
            </summary>
            <ul>
                {ingredientes.map(ingrediente => (
                    <li key={ingrediente.clave} className="item-despensa">
                        <span className="item-compra-texto">
                            <span className="item-compra-nombre">{ingrediente.nombre}</span>
                            <small>{ingrediente.necesitas ? `Necesitás ${ingrediente.necesitas}` : ingrediente.recetas.join(" · ")}</small>
                        </span>
                        <button className="btn-me-falta" aria-label={`Me falta: ${ingrediente.nombre}`} onClick={(e) => sumar(e, ingrediente)}>Me falta</button>
                    </li>
                ))}
            </ul>
        </details>
    );
}

// En el celular lo tildado se queda en su lugar, para deshacerlo ahí mismo, hasta que pasa este tiempo sin tildar nada
const ESPERA_EN_SU_LUGAR_MS = 4000;

// "Necesitás ~13 ml · Pollo a la parrilla". Sin nada para medir ni comprar ("salsa, para servir"), es a gusto
function describirUso({ necesitas, comprar, usaPoco, recetas }) {
    const cuanto = necesitas ? `Necesitás ${necesitas}` : !comprar && "A gusto";
    return [cuanto, usaPoco && "Se usa muy poco: podés reemplazarlo", ...recetas].filter(Boolean).join(" · ");
}

function ContenidoLista({ ejemplo, semana, actual, soloDespensa, onLimpiar, sinRecetas, planVacio, hayFaltantes, ingredientes, cargando, marcadas, faltaMas, todoComprado, onToggleCompra, onAgregar, onQuitar, onIrAlPlan }) {
    // Los pasillos plegados de cada semana: { [semana]: ["Verdulería"] }
    const [plegados, setPlegados] = useState(() => ejemplo ? {} : getPasillosPlegados());
    const [verComprados, setVerComprados] = useState(false);
    const esMovil = useEsMovil();
    // Lo recién tildado que sigue en su lugar: clave → el alto que tenía, para que la lista no se mueva
    const [recientes, setRecientes] = useState(new Map());

    useEffect(() => {
        if (recientes.size === 0) return;
        const temporizador = setTimeout(() => {
            // Si el foco está en uno que se va, pasa al que queda al lado
            const item = document.activeElement?.closest(".item-compra.reciente");
            const vecino = item && [...item.parentElement.querySelectorAll(".item-compra:not(.reciente) input")]
                .sort((a, b) => esAnterior(a, item) - esAnterior(b, item))[0];
            setRecientes(new Map());
            if (item) enfocarSiSePerdio(vecino);
        }, ESPERA_EN_SU_LUGAR_MS);
        return () => clearTimeout(temporizador);
    }, [recientes]);

    function plegar(pasillo, plegado) {
        const otros = (plegados[semana] ?? []).filter(otro => otro !== pasillo);
        const nuevos = { ...plegados, [semana]: plegado ? [...otros, pasillo] : otros };
        setPlegados(nuevos);
        if (!ejemplo) guardarPasillosPlegados(nuevos, actual);
    }

    const plegable = (pasillo) => ({ plegado: (plegados[semana] ?? []).includes(pasillo), onPlegar: (plegado) => plegar(pasillo, plegado) });

    if (cargando) {
        return (
            <div className="lista-compras lista-por-llegar">
                <p className="sr-only" role="status">Cargando ingredientes…</p>
                {Array.from({ length: 8 }, (_, i) => <div key={i} className="por-llegar" aria-hidden="true"></div>)}
            </div>
        );
    }

    // Lo que se agrega aparece en su grupo, aunque estuviera plegado
    function agregar(nombre) {
        const seAgrego = onAgregar(nombre);
        if (seAgrego && plegable(PASILLO_PROPIO).plegado) plegar(PASILLO_PROPIO, false);
        return seAgrego;
    }

    function quitar(e, ingrediente) {
        const item = e.currentTarget.closest(".item-compra");
        const vecino = (item.nextElementSibling ?? item.previousElementSibling)?.querySelector("input");
        onQuitar(ingrediente);
        enfocarSiSePerdio(vecino ?? document.getElementById("campo-agregar-compra"));
    }

    const campo = <AgregarAlgoMas key="agregar" onAgregar={agregar} pideCuenta={ejemplo} />;

    if (ingredientes.length === 0 && !todoComprado) {
        return (
            <div className="lista-compras">
                {/* El aviso de arriba ya dice por qué no hay nada; con solo sal y aceite, no hay nada más que decir */}
                {!hayFaltantes && !soloDespensa && (
                    <div className="estado-vacio">
                        <i className="fa-solid fa-basket-shopping icono-lista-vacia"></i>
                        <p>{textoListaVacia(sinRecetas, planVacio)}</p>
                        {sinRecetas && <button className="btn-filtro" onClick={onIrAlPlan}>Ir al plan</button>}
                    </div>
                )}
                {campo}
            </div>
        );
    }

    // El ingrediente cambia de grupo: el foco pasa al que quedó al lado, para seguir con el teclado
    function alternar(e, ingrediente) {
        const item = e.currentTarget.closest(".item-compra");
        const vecino = (item.nextElementSibling ?? item.previousElementSibling)?.querySelector("input");
        if (esMovil) {
            const nuevos = new Map(recientes);
            if (estaMarcado(ingrediente)) nuevos.delete(ingrediente.clave);
            else nuevos.set(ingrediente.clave, item.offsetHeight);
            setRecientes(nuevos);
        }
        onToggleCompra(ingrediente, { enSuRenglon: esMovil });
        enfocarSiSePerdio(vecino);
    }

    const estaMarcado = ingrediente => marcadas.includes(ingrediente.clave);
    const esReciente = ingrediente => estaMarcado(ingrediente) && recientes.has(ingrediente.clave);
    const lista = (items) => items.map(ingrediente => (
        <ItemCompra key={ingrediente.clave} ingrediente={ingrediente} marcado={estaMarcado(ingrediente)} altoReciente={esReciente(ingrediente) ? recientes.get(ingrediente.clave) : null} faltaMas={faltaMas.includes(ingrediente.clave)} onAlternar={alternar} onQuitar={quitar} />
    ));
    const comprados = ingredientes.filter(ingrediente => estaMarcado(ingrediente) && !esReciente(ingrediente));
    // Lo último que se tildó en el celular todavía se puede deshacer en su lugar. Si faltan recetas, no se sabe
    const listo = todoComprado && comprados.length === ingredientes.length && !hayFaltantes;
    const verDeNuevo = { plegado: !verComprados, onPlegar: (plegado) => setVerComprados(!plegado) };

    return (
        <div className="lista-compras">
            {listo && (
                <div key="listo" className="compras-listo">
                    <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
                    <h3>¡Listo!</h3>
                    <p>{sinRecetas ? "Compraste todo lo de tu lista." : `Tenés todo para ${semana === actual ? "esta semana" : `la semana del ${rangoDeSemana(semana)}`}.`}</p>
                    <button type="button" className="btn-principal" onClick={onIrAlPlan}>Ver mi plan</button>
                </div>
            )}
            {agruparPorPasillo(ingredientes).map(grupo => {
                const enSuLugar = grupo.ingredientes.filter(ingrediente => !estaMarcado(ingrediente) || esReciente(ingrediente));
                const total = grupo.ingredientes.length;
                return enSuLugar.length > 0 && (
                    <GrupoCompras key={grupo.pasillo} {...plegable(grupo.pasillo)} titulo={grupo.pasillo} contador={`${grupo.ingredientes.filter(estaMarcado).length} de ${total}`}>
                        {lista(enSuLugar)}
                    </GrupoCompras>
                );
            })}
            {!listo && campo}
            {comprados.length > 0 && (
                <GrupoCompras key={listo ? "comprados-listo" : "comprados"} {...(listo ? verDeNuevo : plegable("Ya comprados"))} titulo="Ya comprados" contador={comprados.length} clase="comprados">
                    <button id="btnLimpiarCompras" className="btn-limpiar-compras" onClick={onLimpiar}>Limpiar marcados</button>
                    {lista(comprados)}
                </GrupoCompras>
            )}
            {listo && campo}
        </div>
    );
}

// Papel, pan: lo que no sale de las recetas. Si no se agregó (ya estaba o, con `pideCuenta`, falta entrar), lo escrito queda
function AgregarAlgoMas({ onAgregar, pideCuenta }) {
    const [texto, setTexto] = useState("");
    const [error, setError] = useState("");
    const campo = useRef(null);

    function sumar(e) {
        e.preventDefault();
        const nombre = texto.trim();
        if (!nombre) {
            campo.current.focus();
        } else if (onAgregar(nombre)) {
            setTexto("");
            setError("");
            // Lo agregado empuja el campo: sigue a la vista, para sumar otra cosa
            requestAnimationFrame(() => {
                campo.current?.focus({ preventScroll: true });
                campo.current?.scrollIntoView({ block: "nearest" });
            });
        } else if (!pideCuenta) {
            setError(`“${nombre}” ya está en tu lista.`);
            campo.current.focus();
        }
    }

    return (
        <form className="agregar-compra" onSubmit={sumar}>
            <input ref={campo} id="campo-agregar-compra" type="text" aria-label="Agregar algo más a la lista" placeholder="Agregar algo más" maxLength={MAXIMO_NOMBRE_PROPIO} autoComplete="off" enterKeyHint="done" aria-invalid={error !== ""} aria-describedby="error-agregar-compra" value={texto} onChange={(e) => { setTexto(e.target.value); setError(""); }} />
            <button type="submit" className="btn-secundario">Sumar</button>
            <p id="error-agregar-compra" className="mensaje-error" role="alert">{error}</p>
        </form>
    );
}

const esAnterior = (campo, item) => Boolean(item.compareDocumentPosition(campo) & Node.DOCUMENT_POSITION_PRECEDING);

// Lo que tenía el foco se fue de su lugar. Espera a que se dibuje el cambio
function enfocarSiSePerdio(campo) {
    requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return;
        (campo?.isConnected ? campo : document.querySelector(".lista-compras summary"))?.focus({ preventScroll: true });
    });
}

// El navegador avisa también cuando se abre solo, al dibujarlo
function GrupoCompras({ titulo, contador, clase = "", plegado, onPlegar, children }) {
    return (
        <details open={!plegado} onToggle={(e) => { if (e.currentTarget.open === plegado) onPlegar(!plegado); }} className={`grupo-compras ${clase}`}>
            <summary>
                <h3>{titulo}</h3>
                <span className="grupo-compras-contador">{contador}</span>
            </summary>
            <div>{children}</div>
        </details>
    );
}

// `altoReciente`: recién se tildó y sigue en su lugar. "Deshacer" es parte del renglón: tocarlo lo destilda.
// Lo agregado a mano (`esPropio`) lleva además la × para quitarlo, fuera de la etiqueta
function ItemCompra({ ingrediente, marcado, altoReciente, faltaMas, onAlternar, onQuitar }) {
    const { esPropio } = ingrediente;
    const detalle = !esPropio && describirUso(ingrediente);
    const renglon = { className: `item-compra ${marcado ? "comprado" : ""} ${altoReciente ? "reciente" : ""}`, style: altoReciente ? { minHeight: altoReciente } : undefined };

    const etiqueta = (
        <label {...(esPropio ? { className: "item-compra-etiqueta" } : renglon)}>
            <input
                type="checkbox"
                className="check-compra"
                checked={marcado}
                onChange={(e) => onAlternar(e, ingrediente)}
            />
            <span className="item-compra-texto">
                <span className="item-compra-nombre">{ingrediente.nombre}</span>
                {faltaMas && <span className="item-compra-falta">Ahora hace falta más</span>}
                {detalle && !altoReciente && <small>{detalle}</small>}
            </span>
            {altoReciente ? <span className="item-compra-deshacer" aria-hidden="true">Deshacer</span> : ingrediente.comprar && <strong>{ingrediente.comprar}</strong>}
        </label>
    );
    if (!esPropio) return etiqueta;
    return (
        <div {...renglon}>
            {etiqueta}
            {!altoReciente && (
                <button type="button" className="item-compra-quitar" aria-label={`Quitar ${ingrediente.nombre}`} onClick={(e) => onQuitar(e, ingrediente)}>
                    <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
            )}
        </div>
    );
}
