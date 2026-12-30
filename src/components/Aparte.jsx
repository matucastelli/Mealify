import { useEffect, useRef, useState } from "react";
import { enfocarTitulo } from "../lib/foco.js";
import Modal from "./Modal.jsx";

// Si llega antes no se muestra nada: un cartel que aparece y se va distrae
const ESPERA_AVISAR_MS = 400;

const pendientes = new Set();

// Las secciones y las ventanas se bajan aparte, cuando se abren por primera vez: así lo que se ve al entrar llega
// antes. `importar` es el import() y `nombre`, cuál de sus componentes. Una sección (con `oculto`) queda puesta desde
// que se abre, para no perder lo que se estaba haciendo ahí. Se hace acá y no con React.lazy porque ese no puede
// volver a probar si no bajó
export function cargarAparte(importar, { nombre = "default", esVentana = false } = {}) {
    let Componente = null;
    let pedido = null;

    function cargar() {
        pedido ??= importar().then(
            modulo => { Componente = modulo[nombre]; },
            error => { pedido = null; throw error; },
        ).finally(() => pendientes.delete(cargar));
        return pedido;
    }
    pendientes.add(cargar);

    function Aparte({ oculto = false, ...props }) {
        const [estado, setEstado] = useState(Componente == null ? "cargando" : "lista");
        const seAbrio = useRef(false);
        if (!oculto) seAbrio.current = true;
        const espera = useRef(null);
        const hayQueEnfocar = useRef(false);
        const falta = seAbrio.current && Componente == null;

        function terminar(nuevo) {
            hayQueEnfocar.current = espera.current?.contains(document.activeElement) ?? false;
            setEstado(nuevo);
        }

        useEffect(() => {
            if (!falta || estado !== "cargando") return;
            let vigente = true;
            const siSigue = (nuevo) => { if (vigente) terminar(nuevo); };
            cargar().then(() => siSigue("lista"), () => siSigue("fallo"));
            return () => { vigente = false; };
        }, [falta, estado]);

        // El foco estaba en el título de la espera, que ya no está
        useEffect(() => {
            if (!hayQueEnfocar.current) return;
            hayQueEnfocar.current = false;
            enfocarTitulo();
        }, [estado]);

        // Si tampoco baja la segunda vez y hay internet, es que se publicó otra versión: se abre esa
        async function reintentar() {
            try {
                await cargar();
                terminar("lista");
            } catch {
                if (navigator.onLine) window.location.reload();
            }
        }

        if (!seAbrio.current) return null;
        if (Componente != null) return <Componente oculto={oculto} {...props} />;
        const Espera = esVentana ? EsperaVentana : EsperaSeccion;
        return <Espera caja={espera} oculto={oculto} fallo={estado === "fallo"} onReintentar={reintentar} onCerrar={props.onCerrar ?? props.onCancelar} />;
    }
    Aparte.cargar = cargar;
    return Aparte;
}

// Lo que todavía no se abrió, cuando el navegador no tiene otra cosa que hacer
export function adelantarPartes() {
    if (navigator.connection?.saveData) return;
    // Si no baja, se vuelve a pedir al abrirla
    [...pendientes].forEach(cargar => cargar().catch(() => {}));
}

function useTarda() {
    const [tarda, setTarda] = useState(false);
    useEffect(() => {
        const temporizador = setTimeout(() => setTarda(true), ESPERA_AVISAR_MS);
        return () => clearTimeout(temporizador);
    }, []);
    return tarda;
}

function NoBajo({ onReintentar }) {
    return (
        <div role="alert">
            <p>No pudimos abrir esta parte. Revisá tu conexión y probá de nuevo.</p>
            <button type="button" className="btn-filtro" onClick={onReintentar}>Reintentar</button>
        </div>
    );
}

function EsperaSeccion({ caja, oculto, fallo, onReintentar }) {
    const tarda = useTarda();
    return (
        <section ref={caja} className={`seccion estado-vacio ${oculto ? "oculto" : ""}`}>
            <h2 className="sr-only" tabIndex={-1}>Cargando</h2>
            {fallo ? <NoBajo onReintentar={onReintentar} /> : tarda && <p>Cargando…</p>}
        </section>
    );
}

function EsperaVentana({ oculto, fallo, onReintentar, onCerrar }) {
    const tarda = useTarda();
    return (
        <Modal id="modal-espera" abierto={!oculto && (fallo || tarda)} onCerrar={onCerrar} idTitulo="titulo-modal-espera">
            <h3 id="titulo-modal-espera">{fallo ? "Algo falló" : "Cargando…"}</h3>
            {fallo && <NoBajo onReintentar={onReintentar} />}
        </Modal>
    );
}
