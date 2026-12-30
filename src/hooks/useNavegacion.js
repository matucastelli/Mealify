import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { enfocarTitulo } from "../lib/foco.js";
import { hashDeLugar, hashDeReceta, lugarDesdeHash, recetaDesdeHash, tituloDeLugar } from "../lib/ruta.js";
import { alCambiarVentanas, cerrarUltimaVentana, hayVentanas } from "../lib/ventanas.js";

// Si el navegador no avisa que volvió atrás, se sigue igual
const ESPERA_VOLVER_MS = 1000;

const esEntradaDeVentana = () => window.history.state?.ventana === true;
const recetaDeLaDireccion = () => recetaDesdeHash(window.location.hash);

// Lo que se ve, sin contar la ventana. La dirección de una receta no lo dice: está en su entrada del historial.
// Si no lo tiene (se abrió el enlace de una receta), es Buscar
function lugarDeLaDireccion() {
    const hash = recetaDeLaDireccion() == null ? window.location.hash : window.history.state?.fondo ?? hashDeLugar({ seccion: "buscar" });
    return lugarDesdeHash(hash);
}

const esLugar = (lugar) => {
    const actual = lugarDeLaDireccion();
    if (actual == null || lugar.seccion == null) return actual == null && lugar.seccion == null;
    return hashDeLugar(actual) === hashDeLugar(lugar);
};

// La de la portada no tiene hash
const direccionDeLugar = (lugar) => lugar.seccion == null ? window.location.pathname + window.location.search : hashDeLugar(lugar);

// Hasta dónde se había bajado en cada entrada del historial, por su id
const posiciones = new Map();
const nuevoId = () => Math.random().toString(36).slice(2);

// Sección actual (null = portada) y lo que se buscó, conectados con la dirección y el botón Atrás. En el historial
// hay una entrada por cada sección o búsqueda visitada, { id }, y una más mientras hay una ventana abierta,
// { ventana: true, fondo }: Atrás la cierra en vez de cambiar de sección. Si es la de una receta, tiene su dirección.
//   abrirApp: sin una sección en la dirección, arranca en Buscar en lugar de la portada
//   receta: la que está abierta, { id, title }, o null
//   onAbrirReceta(id): la dirección es la de una receta. Devuelve una promesa con false si no se pudo abrir
//   onDejarDeAbrir: se fue de esa dirección antes de que cargara
export function useNavegacion({ abrirApp, receta, onAbrirReceta, onDejarDeAbrir }) {
    const [lugar, setLugar] = useState(() => lugarDeLaDireccion() ?? { seccion: abrirApp ? "buscar" : null, termino: "" });
    const actual = useRef({});
    actual.current = { lugar, receta, onAbrirReceta, onDejarDeAbrir };
    // Receta de la dirección que todavía está cargando, { id }: cuenta como una ventana abierta
    const recetaPedida = useRef(null);
    const temporizador = useRef(null);
    // Mientras se espera la respuesta de history.back() no se toca el historial
    const volviendo = useRef(null);
    // Id de la entrada que se ve. null mientras se pasa a otra: lo que se mueva la página no es de ninguna
    const entrada = useRef(null);
    const bajarHasta = useRef(0);

    // Deja el historial igual a lo que se ve. Espera a que termine el dibujo: al pasar de una
    // ventana a otra, o al cerrarla y cambiar de sección, tiene que ver el resultado final
    function acomodarHistorial() {
        clearTimeout(temporizador.current);
        temporizador.current = setTimeout(() => {
            if (volviendo.current != null) return;

            const { lugar, receta } = actual.current;
            if (!esLugar(lugar)) {
                // La ventana que se cerró deja su lugar a la sección nueva
                const metodo = esEntradaDeVentana() ? "replaceState" : "pushState";
                window.history[metodo]({ id: nuevoId() }, "", direccionDeLugar(lugar));
            }
            if (!esEntradaDeVentana()) {
                if (window.history.state?.id == null) window.history.replaceState({ id: nuevoId() }, "");
                entrada.current = window.history.state.id;
            }

            const fondo = lugar.seccion == null ? window.location.hash : hashDeLugar(lugar);
            const idReceta = receta?.id ?? recetaPedida.current?.id;
            const hash = idReceta == null ? fondo : hashDeReceta(idReceta);
            if (hayVentanas() || recetaPedida.current != null) {
                if (!esEntradaDeVentana()) window.history.pushState({ ventana: true, fondo }, "", hash);
                else if (window.location.hash !== hash) window.history.replaceState({ ventana: true, fondo }, "", hash);
            } else if (esEntradaDeVentana()) {
                volviendo.current = setTimeout(terminarDeVolver, ESPERA_VOLVER_MS);
                window.history.back();
            }
        }, 0);
    }

    function terminarDeVolver() {
        clearTimeout(volviendo.current);
        volviendo.current = null;
        acomodarHistorial();
    }

    // Si se llegó por un enlace, primero deja la entrada de lo que queda atrás: ahí se vuelve al cerrarla
    async function abrirRecetaDeLaDireccion(id) {
        if (!esEntradaDeVentana()) {
            let { lugar } = actual.current;
            if (lugar.seccion == null) {
                lugar = { ...lugar, seccion: "buscar" };
                setLugar(lugar);
            }
            const fondo = hashDeLugar(lugar);
            window.history.replaceState({ id: nuevoId() }, "", fondo);
            window.history.pushState({ ventana: true, fondo }, "", hashDeReceta(id));
        }
        const pedida = { id };
        recetaPedida.current = pedida;
        const seAbrio = await actual.current.onAbrirReceta(id);
        // Si se abrió, deja de estar pedida cuando se dibuja
        if (seAbrio || recetaPedida.current !== pedida) return;
        recetaPedida.current = null;
        acomodarHistorial();
    }

    useEffect(() => {
        // La página la acomoda la app: el navegador lo haría antes de que se dibuje la sección
        window.history.scrollRestoration = "manual";
        // Primera entrada: no suma nada. Se conserva lo que mandó Google, que todavía no se leyó
        const { lugar } = actual.current;
        if (lugar.seccion != null && lugarDeLaDireccion() == null) {
            window.history.replaceState(null, "", window.location.search + hashDeLugar(lugar));
        }
        const idInicial = recetaDeLaDireccion();
        if (idInicial != null) abrirRecetaDeLaDireccion(idInicial);

        function alNavegar() {
            if (volviendo.current != null) {
                terminarDeVolver();
                return;
            }
            const id = recetaDeLaDireccion();
            const esVentana = esEntradaDeVentana();
            if (hayVentanas() && !esVentana) cerrarUltimaVentana();
            if (!esVentana && id == null) {
                entrada.current = window.history.state?.id;
                bajarHasta.current = posiciones.get(entrada.current) ?? 0;
                // Se pudo ir la tarjeta que tenía el foco
                requestAnimationFrame(() => { if (document.activeElement === document.body) enfocarTitulo(); });
            }
            if (esVentana || id == null) {
                const destino = lugarDeLaDireccion();
                // Lo que se buscó se conserva al pasar por otra sección
                setLugar(anterior => destino?.seccion === "buscar" ? destino : { seccion: destino?.seccion ?? null, termino: anterior.termino });
            }
            if (id == null && recetaPedida.current != null) {
                recetaPedida.current = null;
                actual.current.onDejarDeAbrir();
            } else if (id != null && id !== String(actual.current.receta?.id)) {
                // Adelante, o una dirección pegada con la app abierta
                abrirRecetaDeLaDireccion(id);
            }
            // Aunque la sección no cambie: la ventana pudo no cerrarse, o Adelante llevó a una ya cerrada
            acomodarHistorial();
        }

        function alDesplazar() {
            if (entrada.current != null) posiciones.set(entrada.current, window.scrollY);
        }

        window.addEventListener("popstate", alNavegar);
        window.addEventListener("scroll", alDesplazar, { passive: true });
        const dejarDeEscuchar = alCambiarVentanas(acomodarHistorial);
        return () => {
            window.removeEventListener("popstate", alNavegar);
            window.removeEventListener("scroll", alDesplazar);
            dejarDeEscuchar();
            clearTimeout(temporizador.current);
        };
    }, []);

    const { seccion, termino } = lugar;
    // Con Atrás se vuelve a donde se estaba; si no, cada sección se abre desde arriba
    useLayoutEffect(() => {
        window.scrollTo(0, bajarHasta.current);
        bajarHasta.current = 0;
    }, [seccion, termino]);

    useLayoutEffect(() => {
        document.title = tituloDeLugar(lugar, receta?.title);
    }, [seccion, termino, receta?.title]);

    // Después de que la ventana se anotó (los efectos de adentro van primero)
    useEffect(() => {
        if (receta != null) recetaPedida.current = null;
        acomodarHistorial();
    }, [seccion, termino, receta?.id]);

    // Con null, a la portada
    function irA(nuevaSeccion, nuevoTermino = termino) {
        if (nuevaSeccion === seccion && nuevoTermino === termino) return;
        entrada.current = null;
        bajarHasta.current = 0;
        setLugar({ seccion: nuevaSeccion, termino: nuevoTermino });
    }

    return { seccion, termino, irA };
}
