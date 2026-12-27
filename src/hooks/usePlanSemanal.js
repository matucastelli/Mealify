import { useState } from "react";
import { getPlanSemanal, asignarReceta, eliminarReceta, moverReceta } from "../lib/storage.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

export function usePlanSemanal() {
    const [plan, setPlan] = useState(getPlanSemanal);

    useDatosTraidos(() => setPlan(getPlanSemanal()));

    function actualizar() {
        setPlan(getPlanSemanal());
        guardarEnCuenta();
    }

    // Los IDs se guardan como string (igual que en la versión vanilla, que los leía de data-id)
    function asignar(idReceta, dia, franja) {
        const seAsigno = asignarReceta(String(idReceta), dia, franja);
        actualizar();
        return seAsigno;
    }

    function eliminar(id, dia, franja) {
        eliminarReceta(id, dia, franja);
        actualizar();
    }

    function mover(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino) {
        const seMovio = moverReceta(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino);
        actualizar();
        return seMovio;
    }

    return { plan, asignar, eliminar, mover };
}
