import { useEffect, useState } from "react";

// Mismo corte que el CSS: por debajo de 768px las secciones van en una barra abajo, el plan
// muestra un día por vez y la receta es una hoja
const CONSULTA_MOVIL = "(max-width: 767px)";
// El plan con un día por renglón: pantalla ancha y mouse, porque los botones de cada comida son chicos y
// aparecen al pasar por encima. Una tablet acostada ve las tarjetas. En em (1024px con la letra común): con la letra
// del navegador más grande no entran las cinco columnas
const CONSULTA_TABLA = "(min-width: 64em) and (hover: hover)";

function useConsulta(texto) {
    const [cumple, setCumple] = useState(() => window.matchMedia(texto).matches);
    useEffect(() => {
        const consulta = window.matchMedia(texto);
        const alCambiar = (e) => setCumple(e.matches);
        consulta.addEventListener("change", alCambiar);
        return () => consulta.removeEventListener("change", alCambiar);
    }, [texto]);
    return cumple;
}

export const useEsMovil = () => useConsulta(CONSULTA_MOVIL);
export const usePlanEnTabla = () => useConsulta(CONSULTA_TABLA);
