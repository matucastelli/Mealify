import { useEffect, useState } from "react";

// Mismo corte que el CSS: por debajo de 768px el nav es un menú lateral y la receta, una hoja
const CONSULTA_MOVIL = "(max-width: 767px)";

export function useEsMovil() {
    const [esMovil, setEsMovil] = useState(() => window.matchMedia(CONSULTA_MOVIL).matches);
    useEffect(() => {
        const consulta = window.matchMedia(CONSULTA_MOVIL);
        const alCambiar = (e) => setEsMovil(e.matches);
        consulta.addEventListener("change", alCambiar);
        return () => consulta.removeEventListener("change", alCambiar);
    }, []);
    return esMovil;
}
