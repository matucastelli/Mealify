import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { hashDeSeccion, seccionDesdeHash, tituloDeSeccion } from "../lib/ruta.js";
import { alCambiarVentanas, cerrarUltimaVentana, hayVentanas } from "../lib/ventanas.js";

// Si el navegador no avisa que volvió atrás, se sigue igual
const ESPERA_VOLVER_MS = 1000;

const seccionDeLaDireccion = () => seccionDesdeHash(window.location.hash);
const esEntradaDeVentana = () => window.history.state?.ventana === true;

// Sección actual (null = portada), conectada con el botón Atrás. En el historial hay una entrada
// por cada sección visitada y una más, marcada con { ventana: true }, mientras hay una ventana
// abierta: Atrás la cierra en vez de cambiar de sección.
// `abrirApp`: sin una sección en la dirección, arranca en Buscar en lugar de la portada
export function useNavegacion(abrirApp) {
    const [seccion, setSeccion] = useState(() => seccionDeLaDireccion() ?? (abrirApp ? "buscar" : null));
    const seccionActual = useRef(seccion);
    const temporizador = useRef(null);
    // Mientras se espera la respuesta de history.back() no se toca el historial
    const volviendo = useRef(null);

    // Deja el historial igual a lo que se ve. Espera a que termine el dibujo: al pasar de una
    // ventana a otra, o al cerrarla y cambiar de sección, tiene que ver el resultado final
    function acomodarHistorial() {
        clearTimeout(temporizador.current);
        temporizador.current = setTimeout(() => {
            if (volviendo.current != null) return;

            const destino = seccionActual.current;
            if (destino != null && destino !== seccionDeLaDireccion()) {
                // La ventana que se cerró deja su lugar a la sección nueva
                const metodo = esEntradaDeVentana() ? "replaceState" : "pushState";
                window.history[metodo](null, "", hashDeSeccion(destino));
            }

            if (hayVentanas() && !esEntradaDeVentana()) {
                window.history.pushState({ ventana: true }, "");
            } else if (!hayVentanas() && esEntradaDeVentana()) {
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

    useEffect(() => {
        // Al volver no se recupera el scroll: cada sección se abre desde arriba
        window.history.scrollRestoration = "manual";
        // Primera entrada: no suma nada. Se conserva lo que mandó Google, que todavía no se leyó
        if (seccionActual.current != null && seccionDeLaDireccion() == null) {
            window.history.replaceState(null, "", window.location.search + hashDeSeccion(seccionActual.current));
        }

        function alNavegar() {
            if (volviendo.current != null) {
                terminarDeVolver();
                return;
            }
            if (hayVentanas() && !esEntradaDeVentana()) cerrarUltimaVentana();
            setSeccion(seccionDeLaDireccion());
            // Aunque la sección no cambie: la ventana pudo no cerrarse, o Adelante llevó a una ya cerrada
            acomodarHistorial();
        }

        window.addEventListener("popstate", alNavegar);
        const dejarDeEscuchar = alCambiarVentanas(acomodarHistorial);
        return () => {
            window.removeEventListener("popstate", alNavegar);
            dejarDeEscuchar();
            clearTimeout(temporizador.current);
        };
    }, []);

    useLayoutEffect(() => {
        seccionActual.current = seccion;
        document.title = tituloDeSeccion(seccion);
        window.scrollTo(0, 0);
    }, [seccion]);

    useEffect(acomodarHistorial, [seccion]);

    return { seccion, irA: setSeccion };
}
