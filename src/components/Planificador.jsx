import { useCallback, useEffect, useRef, useState } from "react";
import { FRANJAS, describirFranja } from "../lib/constantes.js";
import { useEsMovil } from "../hooks/useEsMovil.js";
import { contarRecetas, describirCantidad, diaDeHoy, fechasDeLaSemana, ultimaSemanaConRecetas } from "../lib/semana.js";
import { esSimple, nombreSimple } from "../lib/simples.js";
import { esPorcionChica } from "../lib/porciones.js";
import { enumerar } from "../lib/textos.js";
import { estadoDelDia, formatearNumero, macrosDelDia, promedioSemanal } from "../lib/macros.js";
import AvisoFaltantes from "./AvisoFaltantes.jsx";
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
// En el celular se ve un día por vez (`diaVisible`); en escritorio, los siete.
// En escritorio las recetas se pueden arrastrar entre franjas; en cualquier pantalla
// (y con teclado) se usan los botones "Repetir", "Mover" y "+ Agregar".
// Con perfil, cada día y el promedio de la semana se comparan con el objetivo diario.
// Las recetas que todavía cargan o que fallaron también se ven: si no, parecerían borradas.
// `favoritos` da el nombre de las que fallaron, cuando está ahí.
// `personas` son para cuántas se cocina: con más de una, se avisa si a los demás les toca más de una porción
export default function Planificador({ oculto, semana, actual, personas, onCambiarSemana, onAbrirCalendario, onVolver, onCopiar, onElegirParaCopiar, planes, plan, recetas, fallidas, reintentando, onReintentar, favoritos, objetivo, onVerReceta, onEliminar, onCambiarPorciones, onSoltar, onAbrirMover, onAbrirRepetir, onAbrirAgregar, onIrAProgreso, diaVisible, onCambiarDia, onVaciar }) {
    const recetaArrastrada = useRef(null);
    const [franjaActiva, setFranjaActiva] = useState(null);
    // La comida que tiene los botones de porciones a la vista: una sola
    const [porcionesAbiertas, setPorcionesAbiertas] = useState(null);
    const titulo = useRef(null);
    const esMovil = useEsMovil();
    // null si se ve otra semana
    const hoy = semana === actual ? diaDeHoy() : null;
    const dias = fechasDeLaSemana(semana);
    const totalesPorDia = dias.map(dia => macrosDelDia(plan[dia.valor], recetas));
    const planVacio = contarRecetas(plan) === 0;
    const seOfreceCopiar = planVacio && Object.keys(planes).length > 0;

    function describirItem(item) {
        const { id } = item;
        if (esSimple(id)) return { estado: "simple", titulo: nombreSimple(item), calorias: item.simple?.calorias };
        if (!recetas.has(id)) return { estado: "cargando" };
        if (!fallidas.has(id)) return { estado: recetas.get(id) == null ? "noExiste" : "lista", receta: recetas.get(id) };
        return { estado: "fallo", titulo: favoritos.find(fav => String(fav.id) === id)?.title };
    }

    const nombreDe = (item) => esSimple(item.id)
        ? nombreSimple(item)
        : recetas.get(item.id)?.title ?? favoritos.find(fav => String(fav.id) === item.id)?.title;

    // La tarjeta desaparece: el foco pasa a la que quedó en su lugar o, si no hay, a "+ Agregar".
    // Al deshacer, vuelve a la receta. Espera a que se dibuje el cambio
    function quitar(e, receta) {
        // Se busca de nuevo cada vez: en el celular, al deshacer se pudo haber cambiado de día
        const enfocar = () => requestAnimationFrame(() => {
            const franja = document.getElementById(idFranja(receta.dia, receta.franja));
            if (franja == null) return;
            const tarjeta = franja.querySelectorAll(".receta-plan-card")[receta.indice];
            (tarjeta?.querySelector("button") ?? franja.querySelector(".btn-agregar-franja"))?.focus();
        });
        onEliminar(receta, enfocar);
        enfocar();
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
    useEffect(cerrarPorciones, [oculto, semana]);

    // key: al volver a la sección se monta de nuevo y los números cuentan otra vez
    const resumen = <ResumenSemana key={oculto ? "oculto" : "visible"} totalesPorDia={totalesPorDia} planVacio={planVacio} objetivo={objetivo} onIrAProgreso={onIrAProgreso} />;

    return (
        <section
            id="planificador"
            className={`seccion ${oculto ? "oculto" : ""}`}
            onDragOver={(e) => e.preventDefault()}
            onClick={(e) => { if (!e.target.closest(".porciones-plan")) cerrarPorciones(); }}
        >
            <div className="seccion-cabecera">
                <h2 ref={titulo} tabIndex={-1}>Plan semanal</h2>
                {!planVacio && (
                    <button id="btnVaciarPlan" className="btn-secundario" aria-label="Vaciar esta semana" title="Vaciar esta semana" onClick={vaciar}>
                        <i className="fa-regular fa-trash-can" aria-hidden="true"></i>
                    </button>
                )}
            </div>
            <SelectorSemana semana={semana} actual={actual} onCambiar={onCambiarSemana} onAbrirCalendario={onAbrirCalendario} onVolver={esMovil ? undefined : onVolver} />
            <AvisoFaltantes texto={textoFallidas(fallidas.size, reintentando)} reintentando={reintentando} onReintentar={onReintentar} />
            {esMovil ? (
                <div className="plan-tira" role="group" aria-label="Día que se ve">
                    {dias.map(dia => (
                        <button
                            key={dia.valor}
                            className={`plan-tira-dia ${dia.valor === diaVisible ? "elegido" : ""} ${dia.valor === hoy ? "hoy" : ""}`}
                            aria-pressed={dia.valor === diaVisible}
                            aria-label={`${dia.nombre} ${dia.fecha.getDate()}${dia.valor === hoy ? ", hoy" : ""}${tieneRecetas(plan[dia.valor]) ? ", con recetas" : ""}`}
                            onClick={() => onCambiarDia(dia.valor)}
                        >
                            {dia.nombre.slice(0, 3)}
                            <strong>{dia.fecha.getDate()}</strong>
                            <PuntoRecetas hay={tieneRecetas(plan[dia.valor])} />
                        </button>
                    ))}
                </div>
            ) : !seOfreceCopiar && resumen}
            {seOfreceCopiar && (
                <SemanaVacia
                    semana={semana}
                    actual={actual}
                    planes={planes}
                    onCopiar={(desde) => { onCopiar(desde, enfocarTitulo); enfocarTitulo(); }}
                    onElegirOtra={() => onElegirParaCopiar(enfocarTitulo)}
                />
            )}
            <div className="plan-dias">
                {dias.map((dia, i) => (!esMovil || dia.valor === diaVisible) && (
                    <div className={`dia ${dia.valor === hoy ? "hoy" : ""}`} key={dia.valor}>
                        <TotalesDia nombre={`${dia.nombre} ${dia.fecha.getDate()}`} esHoy={dia.valor === hoy} totales={totalesPorDia[i]} objetivo={objetivo} />
                        {FRANJAS.map(franja => {
                            const claveFranja = `${dia.valor}|${franja.valor}`;
                            const items = plan[dia.valor][franja.valor];

                            return (
                                <div
                                    className={`franja ${franjaActiva === claveFranja ? "drag-activo" : ""}`}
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
                                    <p className="franja-titulo"><i className={`fa-solid ${franja.icono}`}></i> {franja.nombre}</p>
                                    <div className="franja-recetas">
                                        {items.map((item, i) => (
                                            <RecetaPlanCard
                                                key={`${item.id}-${i}`}
                                                {...describirItem(item)}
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
                                                onVer={() => onVerReceta(item.id, item.porciones)}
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
                                    <button
                                        className={`btn-agregar-franja ${franja.opcional ? "btn-agregar-opcional" : ""}`}
                                        aria-label={`Agregar al ${describirFranja(dia.valor, franja.valor).toLowerCase().replace(" · ", ", ")}`}
                                        onClick={() => onAbrirAgregar(dia.valor, franja.valor)}
                                    >
                                        <i className="fa-solid fa-plus" aria-hidden="true"></i> {franja.opcional ? "Agregar colación" : "Agregar"}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
            {esMovil && semana !== actual && <VolverAEstaSemana onClick={onVolver} />}
            {esMovil && !seOfreceCopiar && resumen}
        </section>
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

const idFranja = (dia, franja) => `franja-${dia}-${franja}`;

const TEXTOS_SIN_RECETA = {
    cargando: "Cargando…",
    fallo: "No pudimos cargarla",
    noExiste: "Receta no disponible",
};

function textoFallidas(cantidad, reintentando) {
    if (reintentando) return "Volviendo a cargar tus recetas…";
    if (cantidad === 0) return "";
    return `No pudimos cargar ${cantidad === 1 ? "1 receta" : `${cantidad} recetas`} de tu plan.`;
}

// Con estado "simple" (una banana) lleva un ícono en lugar de la foto, y no se abre
function RecetaPlanCard({ estado, receta, titulo, calorias, porciones, hayOtros, porcionesAbiertas, onAbrirPorciones, onCerrarPorciones, onCambiarPorciones, onDragStart, onDragEnd, onVer, onRepetir, onMover, onEliminar }) {
    const nombre = receta?.title ?? titulo ?? "receta sin cargar";
    const textoCalorias = (porPorcion) => porPorcion == null ? "Sin datos" : `${formatearNumero(Math.round(porPorcion * porciones))} kcal`;

    return (
        <div className="receta-plan-card" draggable="true" onDragStart={onDragStart} onDragEnd={onDragEnd}>
            {receta == null ? (
                <span className="receta-plan-ver">
                    <ImagenReceta icono={estado === "simple" ? "fa-apple-whole" : undefined} />
                    <span>
                        {titulo && <span className="receta-plan-titulo">{titulo}</span>}
                        {estado === "simple" ? (
                            <span className="receta-detallada-categoria">{textoCalorias(calorias)}</span>
                        ) : (
                            <span className="receta-plan-estado">{TEXTOS_SIN_RECETA[estado]}</span>
                        )}
                    </span>
                </span>
            ) : (
                <button className="receta-plan-ver" onClick={onVer}>
                    <ImagenReceta src={receta.image} />
                    <span>
                        <span className="receta-plan-titulo">{receta.title}</span>
                        <span className="receta-detallada-categoria">{textoCalorias(receta.macros?.calorias)}</span>
                    </span>
                </button>
            )}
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
            {estado !== "noExiste" && (
                <PorcionesPlan
                    porciones={porciones}
                    aviso={hayOtros && esPorcionChica(porciones, receta?.macros?.calorias) ? "Porción chica: para los demás se compra lo mismo" : ""}
                    nombre={nombre}
                    abierto={porcionesAbiertas}
                    onAbrir={onAbrirPorciones}
                    onCerrar={onCerrarPorciones}
                    onCambiar={onCambiarPorciones}
                />
            )}
        </div>
    );
}

// Promedio por día de la semana: kcal grandes a la izquierda y una barra por macro contra el objetivo
function ResumenSemana({ totalesPorDia, planVacio, objetivo, onIrAProgreso }) {
    const promedio = promedioSemanal(totalesPorDia);
    const sumar = (clave) => totalesPorDia.reduce((suma, total) => suma + total[clave], 0);
    const sinDatos = sumar("sinDatos");
    const objetivoOBoton = objetivo == null
        ? <button className="btn-secundario" onClick={onIrAProgreso}>Calculá tu objetivo</button>
        : (
            <p className="resumen-objetivo">
                Objetivo: {formatearNumero(objetivo.calorias)} kcal
                <button className="btn-plan-accion" aria-label="Cambiar tu objetivo en Mi progreso" title="Cambiar objetivo" onClick={onIrAProgreso}>
                    <i className="fa-solid fa-pen"></i>
                </button>
            </p>
        );

    if (promedio == null) {
        return (
            <div className="resumen-semana resumen-semana-vacio">
                <p>{planVacio ? "Agregá recetas" : "Necesitamos los datos de tus recetas"} para ver cuánto comés por día{objetivo != null && " frente a tu objetivo"}.</p>
                {objetivoOBoton}
            </div>
        );
    }

    const estado = objetivo && estadoDelDia(promedio.calorias, objetivo.calorias, promedio.dias, promedio.completo);
    const diferencia = objetivo && promedio.calorias - objetivo.calorias;

    return (
        <div className="resumen-semana">
            <div className="resumen-calorias">
                <p className="resumen-etiqueta">Promedio por día</p>
                <p className="resumen-kcal"><NumeroAnimado valor={promedio.calorias} /> kcal</p>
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
                                <strong><NumeroAnimado valor={promedio[clave]} /></strong>
                                {objetivo != null && ` / ${formatearNumero(objetivo[clave])}`} g
                            </span>
                        </div>
                        {objetivo != null && (
                            <div className="macro-barra" aria-hidden="true">
                                <div style={{ width: `${Math.min(100, (promedio[clave] / objetivo[clave]) * 100)}%` }}></div>
                            </div>
                        )}
                    </div>
                ))}
            </div>
            <p className="resumen-nota">
                Promedio de {promedio.dias === 1 ? "1 día" : `${promedio.dias} días`} con recetas
                {promedio.aMedioArmar > 0 && `, ${promedio.aMedioArmar === promedio.dias ? "" : `${promedio.aMedioArmar} `}a medio armar`}
                {sinDatos > 0 && ` · ${textoSinDatos(sinDatos, sumar("simplesSinDatos"))}`}
            </p>
        </div>
    );
}

// Nombre del día con sus kcal contra el objetivo, barra, estado (±10 %) y los tres macros
function TotalesDia({ nombre, esHoy, totales, objetivo }) {
    const hayDatos = totales.conDatos > 0;
    const estado = objetivo && estadoDelDia(totales.calorias, objetivo.calorias, totales.conDatos, totales.completo);
    const texto = estado && textoEstado(estado, totales.vacias);

    return (
        <div>
            <div className="dia-cabecera">
                <h3>{nombre}{esHoy && <span className="dia-hoy">Hoy</span>}</h3>
                {hayDatos && (
                    <p className="dia-kcal">
                        <strong>{formatearNumero(totales.calorias)}</strong>
                        {objetivo != null && ` / ${formatearNumero(objetivo.calorias)}`} kcal
                    </p>
                )}
            </div>
            {hayDatos && (
                <div className="dia-totales">
                    {estado && (
                        <>
                            <div className={`dia-barra ${estado.estado}`} aria-hidden="true">
                                <div style={{ width: `${Math.min(100, (totales.calorias / objetivo.calorias) * 100)}%` }}></div>
                            </div>
                            {texto && <p className={`estado-kcal ${estado.estado}`}>{texto}</p>}
                        </>
                    )}
                    {NOMBRES_MACROS.map(({ clave, nombre: nombreMacro }) => (
                        <p key={clave} className="dia-macro">
                            <span>{nombreMacro}</span>
                            <span>{formatearNumero(Math.round(totales[clave]))} g</span>
                        </p>
                    ))}
                </div>
            )}
            {totales.sinDatos > 0 && <p className="dia-sin-datos">{textoSinDatos(totales.sinDatos, totales.simplesSinDatos)}</p>}
            {totales.sinMacros.length > 0 && (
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
