import { useCallback, useEffect, useRef, useState } from "react";
import { FRANJAS, describirFranja } from "../lib/constantes.js";
import { leerConocida } from "../lib/cacheRecetas.js";
import { enfocarDiaDelPlan, enfocarEnPlan, idFranja } from "../lib/foco.js";
import { useEsMovil, usePlanEnTabla } from "../hooks/useEsMovil.js";
import { contarRecetas, describirCantidad, diaDeHoy, etiquetaDeDia, fechasDeLaSemana, ultimaSemanaConRecetas } from "../lib/semana.js";
import { esSimple, nombreSimple } from "../lib/simples.js";
import { esPorcionChica } from "../lib/porciones.js";
import { enumerar } from "../lib/textos.js";
import { estadoDelDia, formatearNumero, macrosDelDia, promedioSemanal } from "../lib/macros.js";
import AvisoFaltantes from "./AvisoFaltantes.jsx";
import { FranjaSinFiltrar } from "./FranjaAlergias.jsx";
import ImagenReceta from "./ImagenReceta.jsx";
import PorcionesPlan from "./PorcionesPlan.jsx";
import { PuntoRecetas } from "./ModalCalendario.jsx";
import SelectorSemana, { VolverAEstaSemana } from "./SelectorSemana.jsx";
import { NumeroAnimado } from "./BarrasMacros.jsx";

const NOMBRES_MACROS = [
    { clave: "proteinas", nombre: "Proteínas" },
    { clave: "grasas", nombre: "Grasas" },
    { clave: "carbohidratos", nombre: "Carbohidratos" },
];

// `plan` es el de la semana que se ve (`semana`) y `planes`, todos: si está vacía se puede copiar otra.
// En el celular se ve un día por vez (`diaVisible`) o, con `vista` en "semana", los siete en resumen; en tablet, los siete en tarjetas; en la compu, un día por
// renglón con las comidas de costado. Fuera del celular, proteínas, grasas y carbohidratos se abren a pedido.
// En escritorio las recetas se pueden arrastrar entre franjas; en cualquier pantalla
// (y con teclado) se usan los botones "Repetir", "Mover" y "+ Agregar".
// Con perfil, cada día y el promedio de la semana se comparan con el objetivo diario.
// Las recetas que todavía cargan o que fallaron también se ven: si no, parecerían borradas.
// De las que fallaron, `recetas` puede tener lo que ya se sabía: nombre, foto y calorías, sin ingredientes.
// `personas` son para cuántas se cocina: con más de una, se avisa si a los demás les toca más de una porción.
// `ofertaObjetivo` ({ onCalcular, onOmitir }) está mientras se pueda ofrecer calcular el objetivo: se muestra cuando ya
// hay calorías para comparar. Con `ejemplo` (sin cuenta) no se cambia de semana ni se vacía.
// `compras` ({ total, faltan }) es cuánto tiene la lista de esa semana, o null si todavía no se sabe
export default function Planificador({ ejemplo = false, alergias = [], ofertaObjetivo, oculto, semana, actual, personas, onCambiarSemana, onAbrirCalendario, onVolver, onCopiar, onElegirParaCopiar, planes, plan, recetas, fallidas, reintentando, onReintentar, objetivo, onVerReceta, onEliminar, onCambiarPorciones, onSoltar, onAbrirMover, onAbrirRepetir, onAbrirAgregar, onIrAProgreso, diaVisible, onCambiarDia, vista, onCambiarVista, onVerDia, compras, onIrACompras, onVaciar }) {
    const recetaArrastrada = useRef(null);
    const [franjaActiva, setFranjaActiva] = useState(null);
    // La comida que tiene los botones de porciones a la vista: una sola
    const [porcionesAbiertas, setPorcionesAbiertas] = useState(null);
    // El día con sus macros a la vista: uno solo
    const [diaAbierto, setDiaAbierto] = useState(null);
    const [resumenAbierto, setResumenAbierto] = useState(false);
    const titulo = useRef(null);
    const esMovil = useEsMovil();
    const enTabla = usePlanEnTabla();
    // null si se ve otra semana
    const hoy = semana === actual ? diaDeHoy() : null;
    const dias = fechasDeLaSemana(semana);
    const totalesPorDia = dias.map(dia => macrosDelDia(plan[dia.valor], recetas));
    const planVacio = contarRecetas(plan) === 0;
    const seOfreceCopiar = planVacio && Object.keys(planes).length > 0;
    // Con la semana vacía no hay nada para resumir
    const enSemana = esMovil && !planVacio && vista === "semana";
    // Las del día que se ve, en el celular; si no tiene, o en pantallas más grandes, las de un día promedio
    const delDiaVisible = esMovil ? totalesPorDia[dias.findIndex(dia => dia.valor === diaVisible)].calorias : 0;
    const caloriasOferta = ofertaObjetivo ? delDiaVisible || promedioSemanal(totalesPorDia)?.calorias : null;
    // Todavía no llegó ninguna: se guarda el lugar de los números, para que al llegar no se corra todo
    const calculando = promedioSemanal(totalesPorDia) == null && dias.some(dia => faltaCargar(plan[dia.valor]));

    // De ese día falta alguna receta: sus calorías todavía no se saben
    function faltaCargar(delDia) {
        return Object.values(delDia).flat().some(({ id }) => !esSimple(id) && !recetas.has(id));
    }

    function describirItem(item) {
        const { id } = item;
        if (esSimple(id)) return { estado: "simple", titulo: nombreSimple(item), calorias: item.simple?.calorias };
        // Con el nombre desde el principio, la tarjeta ya tiene su alto
        if (!recetas.has(id)) return { estado: "cargando", titulo: leerConocida(id)?.title };
        return { estado: fallidas.has(id) ? "fallo" : recetas.get(id) == null ? "noExiste" : "lista", receta: recetas.get(id) };
    }

    const nombreDe = (item) => esSimple(item.id) ? nombreSimple(item) : (recetas.has(item.id) ? recetas.get(item.id) : leerConocida(item.id))?.title;
    const faltanSoloIngredientes = [...fallidas].every(id => recetas.get(id)?.macros != null);

    // En la tabla, con la comida vacía, la celda entera es el botón y alcanza con el "+"
    function textoAgregar(items, franja) {
        if (items.length > 0 && (enTabla || esMovil)) return "Otra";
        if (enTabla) return null;
        return franja.opcional && !esMovil ? "Agregar colación" : "Agregar";
    }

    // La tarjeta desaparece: el foco pasa a la que quedó en su lugar o, si no hay, a "+ Agregar".
    // Al deshacer, vuelve a la receta
    function quitar(e, receta) {
        const enfocar = () => enfocarEnPlan(receta);
        // En el ejemplo no se quita nada: se abre la ventana de la cuenta
        if (onEliminar(receta, enfocar) !== false) enfocar();
    }

    // Pregunta antes. El botón desaparece con el plan vacío: el foco pasa al título y, al deshacer, vuelve
    function vaciar() {
        onVaciar({
            alVaciar: () => requestAnimationFrame(() => titulo.current?.focus()),
            alDeshacer: () => requestAnimationFrame(() => document.getElementById("btnVaciarPlan")?.focus()),
        });
    }

    // Los botones desaparecen al copiar: el foco pasa al título
    const enfocarTitulo = () => requestAnimationFrame(() => titulo.current?.focus());

    function soltar(e, dia, franja) {
        e.preventDefault();
        setFranjaActiva(null);
        if (!recetaArrastrada.current) return;

        const contenedor = e.currentTarget.querySelector(".franja-recetas");
        const tarjetaDestino = e.target.closest(".receta-plan-card");
        const indiceDestino = tarjetaDestino && contenedor.contains(tarjetaDestino)
            ? Array.from(contenedor.children).indexOf(tarjetaDestino)
            : contenedor.children.length;

        const { id, diaOrigen, franjaOrigen } = recetaArrastrada.current;
        onSoltar(id, diaOrigen, franjaOrigen, dia, franja, indiceDestino);
        recetaArrastrada.current = null;
    }

    const cerrarPorciones = useCallback(() => setPorcionesAbiertas(null), []);
    // Al ir a otra sección o a otra semana se cierran
    useEffect(() => {
        cerrarPorciones();
        setDiaAbierto(null);
    }, [oculto, semana]);

    const seOfreceObjetivo = caloriasOferta > 0 || (ofertaObjetivo != null && calculando);
    // key: al volver a la sección se monta de nuevo y los números cuentan otra vez
    const claveResumen = oculto ? "oculto" : "visible";
    // Con la tarjeta a la vista, el enlace para calcular el objetivo estaría repetido
    const datosResumen = { totalesPorDia, planVacio, calculando, objetivo, onIrAProgreso, sinEnlace: seOfreceObjetivo };

    return (
        <section
            id="planificador"
            className={`seccion ${oculto ? "oculto" : ""}`}
            onDragOver={(e) => e.preventDefault()}
        >
            <div className="plan-cabecera">
                <div className="seccion-cabecera">
                    <h2 ref={titulo} tabIndex={-1}>Plan</h2>
                    {!planVacio && !ejemplo && (
                        <button id="btnVaciarPlan" aria-label="Vaciar esta semana" title="Vaciar esta semana" onClick={vaciar}>
                            <i className="fa-regular fa-trash-can" aria-hidden="true"></i> Vaciar
                        </button>
                    )}
                </div>
                {!ejemplo && <SelectorSemana semana={semana} actual={actual} onCambiar={onCambiarSemana} onAbrirCalendario={onAbrirCalendario} onVolver={esMovil ? undefined : onVolver} />}
                {!esMovil && !seOfreceCopiar && (
                    <ResumenBreve key={claveResumen} {...datosResumen} abierto={resumenAbierto} onAlternar={() => setResumenAbierto(abierto => !abierto)} />
                )}
            </div>
            {!planVacio && <FranjaSinFiltrar alergias={alergias}>Revisá los ingredientes de cada receta.</FranjaSinFiltrar>}
            {seOfreceObjetivo && (
                <OfertaObjetivo calorias={caloriasOferta} onCalcular={ofertaObjetivo.onCalcular} onOmitir={() => { ofertaObjetivo.onOmitir(); enfocarTitulo(); }} />
            )}
            {!esMovil && !seOfreceCopiar && resumenAbierto && <ResumenSemana {...datosResumen} sinPromedio />}
            <AvisoFaltantes texto={textoFallidas(fallidas.size, reintentando, faltanSoloIngredientes)} reintentando={reintentando} onReintentar={onReintentar} />
            {esMovil && !planVacio && (
                <div className="plan-vistas" role="group" aria-label="Cómo se ve el plan">
                    {[["dia", "Día"], ["semana", "Semana"]].map(([valor, nombre]) => (
                        <button key={valor} type="button" className={(valor === "semana") === enSemana ? "elegida" : ""} aria-pressed={(valor === "semana") === enSemana} onClick={() => onCambiarVista(valor)}>{nombre}</button>
                    ))}
                </div>
            )}
            {enSemana && (
                <SemanaCompacta
                    dias={dias}
                    hoy={hoy}
                    plan={plan}
                    nombreDe={(item) => nombreDe(item) ?? TEXTOS_SIN_RECETA[describirItem(item).estado]}
                    // La lista desaparece: el foco pasa al día, en la tira
                    onElegir={(dia) => { onVerDia(dia); enfocarDiaDelPlan(); }}
                />
            )}
            {esMovil && !enSemana && (
                <div className="plan-tira" role="group" aria-label="Día que se ve">
                    {dias.map(dia => (
                        <button
                            key={dia.valor}
                            className={`plan-tira-dia ${dia.valor === diaVisible ? "elegido" : ""} ${dia.valor === hoy ? "hoy" : ""}`}
                            aria-pressed={dia.valor === diaVisible}
                            aria-label={`${etiquetaDeDia(dia)}${dia.valor === hoy ? ", hoy" : ""}${tieneRecetas(plan[dia.valor]) ? ", con recetas" : ""}`}
                            onClick={() => onCambiarDia(dia.valor)}
                        >
                            <span>{dia.nombre[0]}<span className="plan-tira-resto">{dia.nombre.slice(1, 3)}</span></span>
                            <strong>{dia.fecha.getDate()}</strong>
                            <PuntoRecetas hay={tieneRecetas(plan[dia.valor])} />
                        </button>
                    ))}
                </div>
            )}
            {seOfreceCopiar && (
                <SemanaVacia
                    semana={semana}
                    actual={actual}
                    planes={planes}
                    onCopiar={(desde) => { onCopiar(desde, enfocarTitulo); enfocarTitulo(); }}
                    onElegirOtra={() => onElegirParaCopiar(enfocarTitulo)}
                />
            )}
            {!enSemana && <div className={`plan-dias ${enTabla ? "en-tabla" : ""}`}>
                {enTabla && (
                    // Cada celda ya dice su comida: para el lector de pantalla estaría repetido
                    <div className="plan-comidas" aria-hidden="true">
                        {FRANJAS.map(franja => (
                            <span key={franja.valor}><i className={`fa-solid ${franja.icono}`}></i> {franja.nombre}</span>
                        ))}
                    </div>
                )}
                {dias.map((dia, i) => (!esMovil || dia.valor === diaVisible) && (
                    <div className={`dia ${dia.valor === hoy ? "hoy" : ""}`} key={dia.valor}>
                        <TotalesDia
                            nombre={`${dia.nombre} ${dia.fecha.getDate()}`}
                            esHoy={dia.valor === hoy}
                            totales={totalesPorDia[i]}
                            cargando={faltaCargar(plan[dia.valor])}
                            objetivo={objetivo}
                            plegable={!esMovil}
                            abierto={esMovil || diaAbierto === dia.valor}
                            onAlternar={() => setDiaAbierto(abierto => abierto === dia.valor ? null : dia.valor)}
                        />
                        {FRANJAS.map(franja => {
                            const claveFranja = `${dia.valor}|${franja.valor}`;
                            const items = plan[dia.valor][franja.valor];
                            const enFrase = describirFranja(dia.valor, franja.valor).toLowerCase().replace(" · ", ", ");
                            const texto = textoAgregar(items, franja);
                            // Con lo mismo que se ve, en el mismo orden: es lo que se dice con el control por voz
                            const otra = items.length > 0 && texto !== "Agregar colación" ? "otra " : "";
                            const agregar = `Agregar ${otra}${franja.opcional ? `colación al ${dia.nombre.toLowerCase()}` : `al ${enFrase}`}`;
                            const botonAgregar = (
                                <button
                                    className={`btn-agregar-franja ${franja.opcional ? "btn-agregar-opcional" : ""}`}
                                    aria-label={agregar}
                                    title={enTabla ? agregar : undefined}
                                    onClick={() => onAbrirAgregar(dia.valor, franja.valor)}
                                >
                                    <i className="fa-solid fa-plus" aria-hidden="true"></i> {texto}
                                </button>
                            );

                            return (
                                <div
                                    className={`franja ${items.length === 0 ? "sin-recetas" : ""} ${franjaActiva === claveFranja ? "drag-activo" : ""}`}
                                    key={franja.valor}
                                    id={idFranja(dia.valor, franja.valor)}
                                    onDragEnter={(e) => { e.preventDefault(); setFranjaActiva(claveFranja); }}
                                    onDragLeave={(e) => {
                                        if (!e.currentTarget.contains(e.relatedTarget)) {
                                            setFranjaActiva(activa => activa === claveFranja ? null : activa);
                                        }
                                    }}
                                    onDrop={(e) => soltar(e, dia.valor, franja.valor)}
                                >
                                    <h4 className="franja-titulo"><i className={`fa-solid ${franja.icono}`} aria-hidden="true"></i> {franja.nombre}</h4>
                                    {/* En el celular, en el renglón del título */}
                                    {esMovil && botonAgregar}
                                    <div className="franja-recetas">
                                        {items.map((item, i) => (
                                            <RecetaPlanCard
                                                key={`${item.id}-${i}`}
                                                {...describirItem(item)}
                                                enTabla={enTabla}
                                                porciones={item.porciones}
                                                hayOtros={personas > 1}
                                                porcionesAbiertas={porcionesAbiertas === `${claveFranja}|${item.id}`}
                                                onAbrirPorciones={() => setPorcionesAbiertas(`${claveFranja}|${item.id}`)}
                                                onCerrarPorciones={cerrarPorciones}
                                                onCambiarPorciones={(porciones) => onCambiarPorciones(item.id, dia.valor, franja.valor, porciones)}
                                                onDragStart={() => {
                                                    recetaArrastrada.current = { id: item.id, diaOrigen: dia.valor, franjaOrigen: franja.valor };
                                                }}
                                                onDragEnd={() => setFranjaActiva(null)}
                                                onVer={() => onVerReceta(item.id, { dia: dia.valor, franja: franja.valor, porciones: item.porciones })}
                                                onRepetir={() => onAbrirRepetir(item, dia.valor, franja.valor)}
                                                onMover={() => onAbrirMover(item, dia.valor, franja.valor)}
                                                onEliminar={(e) => quitar(e, {
                                                    item,
                                                    titulo: nombreDe(item),
                                                    dia: dia.valor,
                                                    franja: franja.valor,
                                                    indice: i,
                                                })}
                                            />
                                        ))}
                                    </div>
                                    {!esMovil && botonAgregar}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>}
            {!planVacio && <EnlaceCompras compras={compras} onIr={onIrACompras} />}
            {esMovil && semana !== actual && <VolverAEstaSemana onClick={onVolver} />}
            {esMovil && !seOfreceCopiar && <ResumenSemana key={claveResumen} {...datosResumen} />}
        </section>
    );
}

// En el celular, la semana entera: el almuerzo y la cena de cada día, y qué más tiene. Tocar un día lo abre
function SemanaCompacta({ dias, hoy, plan, nombreDe, onElegir }) {
    const [almuerzo, cena] = ["almuerzo", "cena"].map(valor => FRANJAS.find(franja => franja.valor === valor));

    return (
        <ul className="semana-compacta">
            {dias.map(({ valor: dia, nombre, fecha }) => {
                const otras = FRANJAS.filter(franja => franja !== almuerzo && franja !== cena && plan[dia][franja.valor].length > 0);
                return (
                    <li key={dia}>
                        <button type="button" className={dia === hoy ? "hoy" : ""} onClick={() => onElegir(dia)}>
                            <span className="semana-compacta-dia">
                                <span>{nombre.slice(0, 3)}</span> <strong>{fecha.getDate()}</strong>
                                <span className="sr-only">, {nombre.toLowerCase()}</span>
                                {dia === hoy && <span className="sr-only">, hoy</span>}
                            </span>
                            <span className="semana-compacta-comidas">
                                {[almuerzo, cena].map(franja => {
                                    const [primera, ...mas] = plan[dia][franja.valor];
                                    return (
                                        <span key={franja.valor}>
                                            <i className={`fa-solid ${franja.icono}`} aria-hidden="true"></i>
                                            <span className="sr-only">{franja.nombre}: </span>
                                            {primera ? <span className="semana-compacta-nombre">{nombreDe(primera)}</span> : <><span aria-hidden="true">—</span><span className="sr-only">nada</span></>}
                                            {mas.length > 0 && <span>y {mas.length} más</span>}
                                        </span>
                                    );
                                })}
                                {otras.length > 0 && <small>También {enumerar(otras.map(franja => franja.nombre.toLowerCase()))}</small>}
                            </span>
                            <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}

// Al pie del plan, el camino a la lista que sale de él
function EnlaceCompras({ compras, onIr }) {
    if (compras?.total === 0) return null;
    const cosas = (cantidad) => `${cantidad} ${cantidad === 1 ? "cosa" : "cosas"}`;
    const texto = compras == null ? "Tu lista de compras"
        : compras.faltan === 0 ? "Tu lista: ya compraste todo"
        : compras.faltan === compras.total ? `Tu lista: ${cosas(compras.total)}`
        : `Tu lista: te ${compras.faltan === 1 ? "falta" : "faltan"} ${compras.faltan} de ${cosas(compras.total)}`;

    return (
        <div className="enlace-compras">
            <i className="fa-solid fa-basket-shopping" aria-hidden="true"></i>
            <p>{texto}</p>
            <button type="button" className="btn-link" onClick={onIr}>Ver lista</button>
        </div>
    );
}

// Un número recién dice algo si hay con qué compararlo
function OfertaObjetivo({ calorias, onCalcular, onOmitir }) {
    return (
        <div className="oferta-objetivo">
            <p><strong>{calorias ? formatearNumero(calorias) : "…"} kcal, ¿es mucho o poco para vos?</strong></p>
            <p>Con tu edad, altura y peso estimamos cuánto necesitás por día. Es opcional.</p>
            <div>
                <button type="button" className="btn-principal" onClick={onCalcular}>Calcular mi objetivo</button>
                <button type="button" className="btn-link" onClick={onOmitir}>Ahora no</button>
            </div>
        </div>
    );
}

const tieneRecetas = (dia) => Object.values(dia).some(items => items.length > 0);

// Una semana sin nada, cuando hay otras para copiar
function SemanaVacia({ semana, actual, planes, onCopiar, onElegirOtra }) {
    const anterior = ultimaSemanaConRecetas(planes, semana);

    return (
        <div className="semana-vacia">
            <p>{semana < actual ? "Esa semana no planificaste nada." : "Todavía no planificaste esta semana."}</p>
            {anterior && (
                <button className="btn-principal" onClick={() => onCopiar(anterior)}>
                    Copiar la anterior ({describirCantidad(planes[anterior])})
                </button>
            )}
            <button className="btn-secundario" onClick={onElegirOtra}>Elegir otra semana para copiar</button>
        </div>
    );
}

const TEXTOS_SIN_RECETA = {
    cargando: "Cargando…",
    fallo: "No pudimos cargarla",
    noExiste: "Receta no disponible",
};

function textoFallidas(cantidad, reintentando, soloIngredientes) {
    if (reintentando) return "Volviendo a cargar tus recetas…";
    if (cantidad === 0) return "";
    return `No pudimos cargar ${soloIngredientes ? "los ingredientes de " : ""}${cantidad === 1 ? "1 receta" : `${cantidad} recetas`} de tu plan.`;
}

// Con estado "simple" (una banana) lleva un ícono en lugar de la foto, y no se abre.
// En la tabla las calorías y las porciones van juntas, en un renglón debajo del nombre
function RecetaPlanCard({ enTabla, estado, receta, titulo, calorias, porciones, hayOtros, porcionesAbiertas, onAbrirPorciones, onCerrarPorciones, onCambiarPorciones, onDragStart, onDragEnd, onVer, onRepetir, onMover, onEliminar }) {
    const nombre = receta?.title ?? titulo ?? "receta sin cargar";
    const textoCalorias = (porPorcion) => porPorcion == null ? "Sin datos" : `${formatearNumero(Math.round(porPorcion * porciones))} kcal`;
    const detalle = receta != null
        ? (estado === "fallo" && receta.macros == null ? TEXTOS_SIN_RECETA.fallo : textoCalorias(receta.macros?.calorias))
        : (estado === "simple" ? textoCalorias(calorias) : TEXTOS_SIN_RECETA[estado]);
    const lineaDetalle = <span className={receta != null || estado === "simple" ? "receta-detallada-categoria" : "receta-plan-estado"}>{detalle}</span>;
    const eleccionPorciones = estado !== "noExiste" && (
        <PorcionesPlan
            breve={enTabla}
            porciones={porciones}
            aviso={hayOtros && esPorcionChica(porciones, receta?.macros?.calorias) ? "Porción chica: para los demás se compra lo mismo" : ""}
            nombre={nombre}
            abierto={porcionesAbiertas}
            onAbrir={onAbrirPorciones}
            onCerrar={onCerrarPorciones}
            onCambiar={onCambiarPorciones}
        />
    );

    return (
        <div className={`receta-plan-card ${estado === "cargando" ? "por-cargar" : ""}`} draggable="true" onDragStart={onDragStart} onDragEnd={onDragEnd}>
            {receta == null ? (
                <span className="receta-plan-ver">
                    <ImagenReceta icono={estado === "simple" ? "fa-apple-whole" : undefined} />
                    <span>
                        {titulo && <span className="receta-plan-titulo">{titulo}</span>}
                        {!enTabla && lineaDetalle}
                    </span>
                </span>
            ) : (
                <button className="receta-plan-ver" onClick={onVer}>
                    <ImagenReceta tamano="chica" src={receta.image} />
                    <span>
                        <span className="receta-plan-titulo">{receta.title}</span>
                        {!enTabla && lineaDetalle}
                    </span>
                </button>
            )}
            {/* Avisa que hay más: las acciones aparecen al pasar el mouse */}
            {enTabla && <span className="receta-plan-puntos" aria-hidden="true"><i className="fa-solid fa-puntos"></i></span>}
            <div className="receta-plan-acciones">
                {estado !== "noExiste" && (
                    <>
                        <button className="btn-plan-accion" aria-label={`Repetir ${nombre} en otro día`} title="Repetir en otro día" onClick={onRepetir}>
                            <i className="fa-regular fa-copy" aria-hidden="true"></i>
                        </button>
                        <button className="btn-plan-accion" aria-label={`Mover ${nombre}`} title="Mover" onClick={onMover}>
                            <i className="fa-solid fa-arrows-up-down-left-right" aria-hidden="true"></i>
                        </button>
                    </>
                )}
                <button className="btn-plan-accion btn-eliminar-plan" aria-label={`Quitar ${nombre} del plan`} title="Quitar del plan" onClick={onEliminar}>
                    ×
                </button>
            </div>
            {enTabla ? (
                <div className={`receta-plan-pie ${porcionesAbiertas ? "abierto" : ""}`}>
                    {lineaDetalle}
                    {eleccionPorciones}
                </div>
            ) : eleccionPorciones}
        </div>
    );
}

// El promedio de la semana en un renglón, al lado del título. Los macros se abren abajo (ResumenSemana)
function ResumenBreve({ totalesPorDia, planVacio, calculando, objetivo, onIrAProgreso, sinEnlace, abierto, onAlternar }) {
    const promedio = promedioSemanal(totalesPorDia);
    const calcular = objetivo == null && !sinEnlace && <button className="btn-link" onClick={onIrAProgreso}>Calculá tu objetivo</button>;

    if (promedio == null && !calculando) {
        return (
            <div className="resumen-breve">
                <p>{planVacio ? "Agregá recetas" : "Necesitamos los datos de tus recetas"} para ver cuánto comés por día.</p>
                {calcular}
            </div>
        );
    }

    return (
        <div className="resumen-breve">
            <p>
                <strong>{calculando ? "…" : <NumeroAnimado valor={promedio.calorias} />}{objetivo == null && " kcal"}</strong>{objetivo != null && ` de ${formatearNumero(objetivo.calorias)} kcal`} por día
                {promedio?.aMedioArmar > 0 && " · con días a medio armar"}
            </p>
            <button className="btn-link" aria-expanded={abierto} onClick={onAlternar}>{abierto ? "Ocultar" : "Ver"} proteínas, grasas y carbohidratos</button>
            {calcular}
        </div>
    );
}

// Promedio por día de la semana: kcal grandes a la izquierda y una barra por macro contra el objetivo.
// `sinPromedio`: las kcal ya están en ResumenBreve
function ResumenSemana({ totalesPorDia, planVacio, calculando, objetivo, onIrAProgreso, sinEnlace, sinPromedio = false }) {
    const promedio = promedioSemanal(totalesPorDia);
    const sumar = (clave) => totalesPorDia.reduce((suma, total) => suma + total[clave], 0);
    const sinDatos = sumar("sinDatos");
    const objetivoOBoton = objetivo == null
        ? !sinEnlace && <button className="btn-secundario" onClick={onIrAProgreso}>Calculá tu objetivo</button>
        : (
            <p className="resumen-objetivo">
                Objetivo: {formatearNumero(objetivo.calorias)} kcal
                <button className="btn-plan-accion" aria-label="Cambiar tu objetivo en Mi progreso" title="Cambiar objetivo" onClick={onIrAProgreso}>
                    <i className="fa-solid fa-pen"></i>
                </button>
            </p>
        );

    if (promedio == null && !calculando) {
        if (sinPromedio) return null;
        return (
            <div className="resumen-semana resumen-semana-vacio">
                <p>{planVacio ? "Agregá recetas" : "Necesitamos los datos de tus recetas"} para ver cuánto comés por día{objetivo != null && " frente a tu objetivo"}.</p>
                {objetivoOBoton}
            </div>
        );
    }

    const numero = (clave) => calculando ? "…" : <NumeroAnimado valor={promedio[clave]} />;
    const estado = objetivo && !calculando && estadoDelDia(promedio.calorias, objetivo.calorias, promedio.dias, promedio.completo);
    const diferencia = estado && promedio.calorias - objetivo.calorias;

    return (
        <div className="resumen-semana">
            <div className="resumen-calorias">
                {!sinPromedio && (
                    <>
                        <p className="resumen-etiqueta">Promedio por día</p>
                        <p className="resumen-kcal">{numero("calorias")} kcal</p>
                    </>
                )}
                {objetivoOBoton}
                {estado && estado.estado !== "incompleto" && (
                    <p className={`estado-kcal ${estado.estado}`}>
                        {diferencia === 0
                            ? "Justo en tu objetivo"
                            : `${formatearNumero(Math.abs(diferencia))} kcal por ${diferencia > 0 ? "encima" : "debajo"}`}
                    </p>
                )}
            </div>
            <div className="resumen-macros">
                {NOMBRES_MACROS.map(({ clave, nombre }) => (
                    <div key={clave} className="macro">
                        <div className="macro-texto">
                            <span>{nombre}</span>
                            <span>
                                <strong>{numero(clave)}</strong>
                                {objetivo != null && ` / ${formatearNumero(objetivo[clave])}`} g
                            </span>
                        </div>
                        {objetivo != null && (
                            <div className="macro-barra" aria-hidden="true">
                                <div style={{ width: calculando ? 0 : `${Math.min(100, (promedio[clave] / objetivo[clave]) * 100)}%` }}></div>
                            </div>
                        )}
                    </div>
                ))}
            </div>
            <p className="resumen-nota">
                {calculando ? "Calculando…" : `Promedio de ${promedio.dias === 1 ? "1 día" : `${promedio.dias} días`} con recetas`}
                {promedio?.aMedioArmar > 0 && `, ${promedio.aMedioArmar === promedio.dias ? "" : `${promedio.aMedioArmar} `}a medio armar`}
                {sinDatos > 0 && ` · ${textoSinDatos(sinDatos, sumar("simplesSinDatos"))}`}
            </p>
        </div>
    );
}

// Nombre del día con sus kcal contra el objetivo, barra, estado (±10 %) y los tres macros. `plegable`: el
// estado y los macros se abren y se cierran al tocar las kcal. `cargando`: mientras no hay ninguna caloría, se
// guarda el lugar para que al llegar no se corra todo
function TotalesDia({ nombre, esHoy, totales, cargando, objetivo, plegable, abierto, onAlternar }) {
    const calculando = cargando && totales.conDatos === 0;
    const hayDatos = calculando || totales.conDatos > 0;
    const estado = objetivo && (calculando ? { estado: "incompleto" } : estadoDelDia(totales.calorias, objetivo.calorias, totales.conDatos, totales.completo));
    const texto = calculando ? "Calculando…" : estado && textoEstado(estado, totales.vacias);
    const kcal = (
        <>
            <strong>{calculando ? "…" : formatearNumero(totales.calorias)}</strong>
            {objetivo != null && ` / ${formatearNumero(objetivo.calorias)}`} kcal
        </>
    );

    return (
        <div className="dia-cabeza">
            <div className="dia-cabecera">
                <h3>{nombre} {esHoy && <span className="dia-hoy">Hoy</span>}</h3>
                {hayDatos && (plegable ? (
                    <button className="dia-kcal" aria-expanded={abierto} title="Ver proteínas, grasas y carbohidratos" onClick={onAlternar}>
                        <span>{kcal}</span> <i className="fa-solid fa-chevron-down" aria-hidden="true"></i>
                        <span className="sr-only">Proteínas, grasas y carbohidratos del {nombre.toLowerCase()}</span>
                    </button>
                ) : (
                    <p className="dia-kcal">{kcal}</p>
                ))}
            </div>
            {hayDatos && (
                <div className="dia-totales">
                    {estado && (
                        <>
                            <div className={`dia-barra ${estado.estado}`} aria-hidden="true">
                                <div style={{ width: `${Math.min(100, (totales.calorias / objetivo.calorias) * 100)}%` }}></div>
                            </div>
                            {abierto && texto && <p className={`estado-kcal ${estado.estado}`}>{texto}</p>}
                        </>
                    )}
                    {abierto && NOMBRES_MACROS.map(({ clave, nombre: nombreMacro }) => (
                        <p key={clave} className="dia-macro">
                            <span>{nombreMacro}</span>
                            <span>{calculando ? "…" : formatearNumero(Math.round(totales[clave]))} g</span>
                        </p>
                    ))}
                </div>
            )}
            {totales.sinDatos > 0 && <p className="dia-sin-datos">{textoSinDatos(totales.sinDatos, totales.simplesSinDatos)}</p>}
            {abierto && totales.sinMacros.length > 0 && (
                <p className="dia-sin-datos">Sin contar proteínas, grasas ni carbohidratos de {enumerar([...new Set(totales.sinMacros)])}</p>
            )}
        </div>
    );
}

// Sin comidas vacías, está incompleto porque falta algún dato: eso ya se dice aparte
function textoEstado({ estado, diferencia }, vacias) {
    if (estado === "incompleto") {
        const comidas = FRANJAS.filter(franja => vacias.includes(franja.valor)).map(franja => franja.conArticulo);
        return comidas.length > 0 && `Te quedan ${formatearNumero(diferencia)} kcal para ${enumerar(comidas)}`;
    }
    if (estado === "de-mas") return `${formatearNumero(diferencia)} kcal de más`;
    if (estado === "de-menos") return `Faltan ${formatearNumero(diferencia)} kcal`;
    return "En objetivo";
}

// `simples` es cuántas de esas no son recetas
function textoSinDatos(cantidad, simples) {
    const nombre = simples > 0 ? "comida" : "receta";
    return `${cantidad} ${nombre}${cantidad === 1 ? "" : "s"} sin datos`;
}
