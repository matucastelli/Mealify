import { useState } from "react";
import { getPlanSemanal, asignarReceta, eliminarReceta, guardarPlan, insertarReceta, moverReceta } from "../lib/storage.js";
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

    function restaurar(id, dia, franja, indice) {
        const seRestauro = insertarReceta(id, dia, franja, indice);
        actualizar();
        return seRestauro;
    }

    function mover(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino) {
        const seMovio = moverReceta(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino);
        actualizar();
        return seMovio;
    }

    function reemplazar(nuevoPlan) {
        guardarPlan(nuevoPlan);
        actualizar();
    }

    return { plan, asignar, eliminar, restaurar, mover, reemplazar };
}
