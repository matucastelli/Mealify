import { useRef, useState } from "react";
import { alternarAlergia, sumarEscritas } from "../lib/alergias.js";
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

    function guardar(alergias) {
        actual.current = alergias;
        guardarAlergias(alergias);
        setAlergias(alergias);
        guardarEnCuenta();
    }

    const alternar = (valor) => guardar(alternarAlergia(actual.current, valor));

    // Las que se escriben. Devuelve qué se sumó, o si ya no hay lugar (ver sumarEscritas)
    function sumar(texto) {
        const resultado = sumarEscritas(actual.current, texto);
        if (!resultado.completo && resultado.nuevas.length > 0) guardar(resultado.alergias);
        return resultado;
    }

    return { alergias, alternar, sumar };
}
