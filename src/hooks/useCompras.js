import { useState } from "react";
import { getComprasMarcadas, getComprasOcultas, toggleCompra, ocultarComprasMarcadas, mostrarCompras, restaurarCompras, guardarCompras, getPersonas, guardarPersonas } from "../lib/storage.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

export function useCompras() {
    const [marcadas, setMarcadas] = useState(getComprasMarcadas);
    const [ocultas, setOcultas] = useState(getComprasOcultas);
    const [personas, setPersonas] = useState(getPersonas);

    useDatosTraidos(() => {
        releer();
        setPersonas(getPersonas());
    });

    function releer() {
        setMarcadas(getComprasMarcadas());
        setOcultas(getComprasOcultas());
    }

    function actualizar() {
        releer();
        guardarEnCuenta();
    }

    function alternarCompra(clave) {
        toggleCompra(clave);
        actualizar();
    }

    function limpiarMarcadas() {
        ocultarComprasMarcadas();
        actualizar();
    }

    // Vuelve a mostrar ingredientes ocultos (por ejemplo, al planificar de nuevo una receta)
    function mostrar(claves) {
        mostrarCompras(claves);
        actualizar();
    }

    function restaurar() {
        restaurarCompras();
        actualizar();
    }

    function reponer(compras) {
        guardarCompras(compras);
        actualizar();
    }

    function cambiarPersonas(cantidad) {
        guardarPersonas(cantidad);
        setPersonas(cantidad);
        guardarEnCuenta();
    }

    return { marcadas, ocultas, personas, alternarCompra, limpiarMarcadas, mostrar, restaurar, reponer, cambiarPersonas };
}
