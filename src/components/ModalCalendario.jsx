import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { claveDeSemana, contarRecetas, describirCantidad, diaDeHoy, fechaConTecla, fechasDeLaSemana, MAXIMO_ADELANTE, PRIMERA_SEMANA, semanasDelMes, sumarSemanas } from "../lib/semana.js";
import { DIAS } from "../lib/constantes.js";
import Modal from "./Modal.jsx";

// El mes, con un punto en los días que tienen recetas. Tocar un día elige su semana. Con `paraCopiar`
// se elige de qué semana copiar: abre en esa, y las vacías no sirven. Con el teclado los días son una sola parada: se
// anda con las flechas, Inicio y Fin (la semana) y RePág y AvPág (el mes)
export default function ModalCalendario({ semana, dia, actual, planes, paraCopiar, onElegir, onCerrar }) {
    const tabla = useRef(null);
    const [enfocada, setEnfocada] = useState(() => paraCopiar
        ? fechasDeLaSemana(paraCopiar)[0].fecha
        : fechasDeLaSemana(semana).find(d => d.valor === dia).fecha);
    const [{ anio, mes }, setMes] = useState({ anio: enfocada.getFullYear(), mes: enfocada.getMonth() });
    const semanas = semanasDelMes(anio, mes);
    // Si se cambió de mes, el día 1
    const parada = semanas.includes(claveDeSemana(enfocada)) ? enfocada : new Date(anio, mes, 1);
    const [vacia, setVacia] = useState(false);
    const ultima = sumarSemanas(actual, MAXIMO_ADELANTE);
    const titulo = new Date(anio, mes, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" });

    function elegir(enSemana, enDia) {
        if (enSemana < PRIMERA_SEMANA || enSemana > ultima) return;
        if (paraCopiar && contarRecetas(planes[enSemana]) === 0) setVacia(true);
        else onElegir(enSemana, enDia);
    }

    function moverse(e) {
        const nueva = e.altKey || e.ctrlKey || e.metaKey ? null : fechaConTecla(parada, e.key);
        if (nueva == null) return;
        e.preventDefault();
        const enSemana = claveDeSemana(nueva);
        if (enSemana < PRIMERA_SEMANA || enSemana > ultima) return;
        flushSync(() => {
            setEnfocada(nueva);
            setMes({ anio: nueva.getFullYear(), mes: nueva.getMonth() });
        });
        tabla.current.querySelector("button[tabindex='0']").focus();
    }

    const flecha = (paso, icono, etiqueta) => {
        const nuevo = new Date(anio, mes + paso, 1);
        const enElLimite = claveDeSemana(new Date(anio, mes + paso + 1, 0)) < PRIMERA_SEMANA || claveDeSemana(nuevo) > ultima;
        return (
            <button
                type="button"
                className="calendario-flecha"
                aria-label={etiqueta}
                aria-disabled={enElLimite}
                onClick={() => { if (!enElLimite) setMes({ anio: nuevo.getFullYear(), mes: nuevo.getMonth() }); }}
            >
                <i className={`fa-solid ${icono}`} aria-hidden="true"></i>
            </button>
        );
    };

    return (
        <Modal id="modal-calendario" abierto onCerrar={onCerrar} idTitulo="titulo-calendario" idBotonCerrar="btnCerrarCalendario">
            <div className="calendario-mes">
                {flecha(-1, "fa-chevron-left", "Mes anterior")}
                <h3 id="titulo-calendario" aria-live="polite">{titulo}</h3>
                {flecha(1, "fa-chevron-right", "Mes siguiente")}
            </div>
            <p className="calendario-nota" role="status">
                {vacia ? "Esa semana está vacía. Elegí otra." : paraCopiar ? "Tocá la semana que querés copiar" : "Los días con punto tienen recetas"}
            </p>
            <table ref={tabla} className="calendario" role="grid" aria-labelledby="titulo-calendario" onKeyDown={moverse}>
                <thead>
                    <tr>{DIAS.map(d => <th key={d.valor} scope="col"><abbr title={d.nombre}>{d.nombre[0]}</abbr></th>)}</tr>
                </thead>
                <tbody>
                    {semanas.map(enSemana => (
                        <tr key={enSemana} className={enSemana === semana ? "elegida" : ""}>
                            {fechasDeLaSemana(enSemana).map(({ valor, nombre, fecha }) => {
                                const delDia = { [valor]: planes[enSemana]?.[valor] ?? {} };
                                const hayRecetas = contarRecetas(delDia) > 0;
                                const esHoy = enSemana === actual && valor === diaDeHoy();
                                return (
                                    <td key={valor} className={`${fecha.getMonth() === mes ? "" : "fuera"} ${esHoy ? "hoy" : ""}`}>
                                        <button
                                            type="button"
                                            tabIndex={fecha.getTime() === parada.getTime() ? 0 : -1}
                                            onFocus={() => setEnfocada(fecha)}
                                            aria-label={[
                                                `${nombre} ${fecha.getDate()} de ${fecha.toLocaleDateString("es-AR", { month: "long" })}`,
                                                esHoy && "hoy",
                                                hayRecetas && describirCantidad(delDia),
                                            ].filter(Boolean).join(", ")}
                                            aria-disabled={enSemana < PRIMERA_SEMANA || enSemana > ultima}
                                            onClick={() => elegir(enSemana, valor)}
                                        >
                                            <span>{fecha.getDate()}</span>
                                            <PuntoRecetas hay={hayRecetas} />
                                        </button>
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
            {!paraCopiar && <button type="button" className="btn-secundario" onClick={() => onElegir(claveDeSemana(), diaDeHoy())}>Ir a hoy</button>}
        </Modal>
    );
}

// Siempre ocupa su lugar, así los números quedan alineados
export function PuntoRecetas({ hay }) {
    return <span className={`punto-recetas ${hay ? "hay" : ""}`} aria-hidden="true"></span>;
}
