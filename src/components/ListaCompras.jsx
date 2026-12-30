import { useEffect, useRef, useState } from "react";
import { useEsMovil } from "../hooks/useEsMovil.js";
import { agruparPorPasillo, separarDespensa } from "../lib/listaCompras.js";
import { MAX_PERSONAS } from "../lib/constantes.js";
import { getPasillosPlegados, guardarPasillosPlegados } from "../lib/storage.js";
import { enumerar } from "../lib/textos.js";
import AvisoFaltantes from "./AvisoFaltantes.jsx";
import ComoFunciona from "./ComoFunciona.jsx";
import { FranjaSinFiltrar } from "./FranjaAlergias.jsx";
import SelectorSemana from "./SelectorSemana.jsx";

// Es la de la semana que se ve, la misma que en el plan.
// `fallidas` son las recetas del plan que no se pudieron traer y `noDisponibles` las que ya no existen:
// sus ingredientes faltan en la lista, y hay que decirlo.
// `ingredientes` son todos los del plan. Los limpiados (`ocultas`) no se listan, pero cuentan como
// comprados: así el avance no se pierde. `faltaMas` son los que se habían comprado y ya no alcanzan.
// El aceite, la sal y las especias van aparte ("Seguro ya tenés") y no cuentan, salvo los de `faltan`.
// Con `ejemplo` (sin cuenta) no se cambia de semana ni se guardan los pasillos plegados
export default function ListaCompras({ ejemplo = false, alergias = [], oculto, semana, actual, onCambiarSemana, onAbrirCalendario, onVolver, sinRecetas, planVacio, ingredientes: todos, cargando, fallidas, noDisponibles, reintentando, onReintentar, marcadas, ocultas, faltan, faltaMas, personas, onCambiarPersonas, onMeFalta, onToggleCompra, onLimpiar, onRestaurar, onIrAlPlan }) {
    const titulo = useRef(null);
    const { despensa, paraComprar } = separarDespensa(todos, { marcadas, ocultas, faltan });
    const ingredientes = paraComprar.filter(ingrediente => !ocultas.includes(ingrediente.clave));
    const limpiados = paraComprar.length - ingredientes.length;
    const comprados = paraComprar.length - ingredientes.filter(ingrediente => !marcadas.includes(ingrediente.clave)).length;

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
                    <p>Los ingredientes de las recetas de tu plan.</p>
                    <p className="compras-contador" role="status">
                        {!cargando && paraComprar.length > 0 && `${comprados} de ${paraComprar.length} comprados`}
                    </p>
                    <ComoFunciona />
                </div>
            </div>
            {!ejemplo && <SelectorSemana semana={semana} actual={actual} onCambiar={onCambiarSemana} onAbrirCalendario={onAbrirCalendario} onVolver={onVolver} />}
            {!cargando && paraComprar.length > 0 && (
                <div className="compras-avance" aria-hidden="true">
                    <div style={{ width: `${(comprados / paraComprar.length) * 100}%` }}></div>
                </div>
            )}
            {!cargando && todos.length > 0 && <FranjaSinFiltrar alergias={alergias}>Revisá la lista antes de comprar.</FranjaSinFiltrar>}
            <AvisoFaltantes
                texto={reintentando ? "Volviendo a cargar tus recetas…" : textoFaltantes(fallidas, "que no pudimos cargar")}
                reintentando={reintentando}
                onReintentar={onReintentar}
            />
            <AvisoFaltantes texto={textoFaltantes(noDisponibles, noDisponibles === 1 ? "que ya no está disponible" : "que ya no están disponibles")} />
            {!cargando && ingredientes.length + despensa.length > 0 && <ParaCuantos personas={personas} onCambiar={onCambiarPersonas} />}
            <div id="listaCompras">
                {!cargando && despensa.length > 0 && (
                    <div className="lista-compras">
                        <SeguroYaTenes ingredientes={despensa} onMeFalta={onMeFalta} alQuedarVacio={() => titulo.current.focus({ preventScroll: true })} />
                    </div>
                )}
                <ContenidoLista key={semana} ejemplo={ejemplo} semana={semana} actual={actual} soloDespensa={paraComprar.length === 0 && despensa.length > 0} onLimpiar={() => usar(onLimpiar, "#btnRestaurarCompras")} sinRecetas={sinRecetas} planVacio={planVacio} hayFaltantes={fallidas + noDisponibles > 0 || reintentando} ingredientes={ingredientes} cargando={cargando} marcadas={marcadas} faltaMas={faltaMas} onToggleCompra={onToggleCompra} onIrAlPlan={onIrAlPlan} />
                {!cargando && limpiados > 0 && (
                    <div className="compras-limpiados">
                        <p>{limpiados === 1 ? "Limpiaste 1 ingrediente" : `Limpiaste ${limpiados} ingredientes`}</p>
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
            <div>
                <p id="para-cuantos-titulo" className="para-cuantos-titulo">
                    <i className="fa-solid fa-user-group" aria-hidden="true"></i> ¿Para cuántos comprás?
                </p>
                <p className="para-cuantos-ayuda">{personas === 1 ? "Con las porciones de tu plan" : "Contamos tus porciones y una más por cada persona"}</p>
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

const enMinuscula = (nombre) => nombre.charAt(0).toLowerCase() + nombre.slice(1);

function resumirNombres(ingredientes) {
    const nombres = ingredientes.map(({ nombre }, i) => i === 0 ? nombre : enMinuscula(nombre));
    return nombres.length <= 5 ? enumerar(nombres) : `${nombres.slice(0, 4).join(", ")} y ${nombres.length - 4} más`;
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
                    <small className="despensa-nombres">{resumirNombres(ingredientes)}</small>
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

function ContenidoLista({ ejemplo, semana, actual, soloDespensa, onLimpiar, sinRecetas, planVacio, hayFaltantes, ingredientes, cargando, marcadas, faltaMas, onToggleCompra, onIrAlPlan }) {
    // Los pasillos plegados de cada semana: { [semana]: ["Verdulería"] }
    const [plegados, setPlegados] = useState(() => ejemplo ? {} : getPasillosPlegados());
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
        return <div className="estado-vacio"><p>Cargando ingredientes...</p></div>;
    }

    if (ingredientes.length === 0) {
        // El aviso de arriba ya dice por qué no hay nada; con solo sal y aceite, no hay nada más que decir
        if (hayFaltantes || soloDespensa) return null;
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
        <ItemCompra key={ingrediente.clave} ingrediente={ingrediente} marcado={estaMarcado(ingrediente)} altoReciente={esReciente(ingrediente) ? recientes.get(ingrediente.clave) : null} faltaMas={faltaMas.includes(ingrediente.clave)} onAlternar={alternar} />
    ));
    const comprados = ingredientes.filter(ingrediente => estaMarcado(ingrediente) && !esReciente(ingrediente));

    return (
        <div className="lista-compras">
            {agruparPorPasillo(ingredientes).map(grupo => {
                const enSuLugar = grupo.ingredientes.filter(ingrediente => !estaMarcado(ingrediente) || esReciente(ingrediente));
                const total = grupo.ingredientes.length;
                return enSuLugar.length > 0 && (
                    <GrupoCompras key={grupo.pasillo} {...plegable(grupo.pasillo)} titulo={grupo.pasillo} contador={`${grupo.ingredientes.filter(estaMarcado).length} de ${total}`}>
                        {lista(enSuLugar)}
                    </GrupoCompras>
                );
            })}
            {comprados.length > 0 && (
                <GrupoCompras key="comprados" {...plegable("Ya comprados")} titulo="Ya comprados" contador={comprados.length} clase="comprados">
                    <button id="btnLimpiarCompras" className="btn-limpiar-compras" onClick={onLimpiar}>Limpiar marcados</button>
                    {lista(comprados)}
                </GrupoCompras>
            )}
        </div>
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

// `altoReciente`: recién se tildó y sigue en su lugar. "Deshacer" es parte del renglón: tocarlo lo destilda
function ItemCompra({ ingrediente, marcado, altoReciente, faltaMas, onAlternar }) {
    const detalle = describirUso(ingrediente);

    return (
        <label className={`item-compra ${marcado ? "comprado" : ""} ${altoReciente ? "reciente" : ""}`} style={altoReciente ? { minHeight: altoReciente } : undefined}>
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
}
