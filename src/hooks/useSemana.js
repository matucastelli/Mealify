import { useEffect, useRef, useState } from "react";
import { claveDeSemana, semanaAlVolver } from "../lib/semana.js";

// La semana que se ve en el plan y en la lista de compras, y cuál es la actual. Si la app quedó
// abierta de una semana a la otra, al volver se pasa a la nueva
export function useSemana() {
    const [actual, setActual] = useState(() => claveDeSemana());
    const [semana, elegir] = useState(actual);
    const ultimaActual = useRef(actual);

    useEffect(() => {
        function revisar() {
            const nueva = claveDeSemana();
            const anterior = ultimaActual.current;
            if (document.visibilityState !== "visible" || nueva === anterior) return;
            ultimaActual.current = nueva;
            setActual(nueva);
            elegir(elegida => semanaAlVolver({ elegida, actualAnterior: anterior, actualNueva: nueva }));
        }
        document.addEventListener("visibilitychange", revisar);
        window.addEventListener("focus", revisar);
        // Con la app a la vista a la medianoche del domingo
        const cadaMinuto = setInterval(revisar, 60000);
        return () => {
            document.removeEventListener("visibilitychange", revisar);
            window.removeEventListener("focus", revisar);
            clearInterval(cadaMinuto);
        };
    }, []);

    return { semana, actual, elegir };
}
