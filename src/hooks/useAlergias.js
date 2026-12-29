import { useRef, useState } from "react";
import { alternarAlergia } from "../lib/alergias.js";
import { getAlergias, guardarAlergias } from "../lib/storage.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

// Las alergias propias: se cargan en Mi progreso y se sacan de todas las búsquedas
export function useAlergias() {
    const [alergias, setAlergias] = useState(getAlergias);
    // Lo último guardado: tocando dos seguidas, la segunda no pisa a la primera
    const actual = useRef(alergias);

    useDatosTraidos(() => {
        actual.current = getAlergias();
        setAlergias(actual.current);
    });

    function alternar(valor) {
        actual.current = alternarAlergia(actual.current, valor);
        guardarAlergias(actual.current);
        setAlergias(actual.current);
        guardarEnCuenta();
    }

    return { alergias, alternar };
}
