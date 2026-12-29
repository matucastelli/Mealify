import { useState } from "react";
import { getPlanes, asignarReceta, cambiarPorciones, crearPlanVacio, eliminarReceta, guardarPlan, insertarReceta, moverReceta } from "../lib/storage.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

const VACIO = crearPlanVacio();

// `planes` son todas las semanas con recetas y `plan`, el de la que se ve. Cada comida es
// { semana, dia, franja }: lo que se deshace vuelve a su semana, aunque ya se esté viendo otra
export function usePlanSemanal(semana) {
    const [planes, setPlanes] = useState(getPlanes);

    useDatosTraidos(() => setPlanes(getPlanes()));

    function actualizar() {
        setPlanes(getPlanes());
        guardarEnCuenta();
    }

    // Devuelve false si ya estaba en esa comida
    function asignar(item, comida) {
        const seAsigno = asignarReceta(item, comida.semana, comida.dia, comida.franja);
        actualizar();
        return seAsigno;
    }

    function asignarVarios(item, comidas) {
        for (const { semana, dia, franja } of comidas) asignarReceta(item, semana, dia, franja);
        actualizar();
    }

    function eliminarVarios(id, comidas) {
        for (const { semana, dia, franja } of comidas) eliminarReceta(id, semana, dia, franja);
        actualizar();
    }

    function eliminar(id, { semana, dia, franja }) {
        eliminarReceta(id, semana, dia, franja);
        actualizar();
    }

    function restaurar(item, { semana, dia, franja }, indice) {
        const seRestauro = insertarReceta(item, semana, dia, franja, indice);
        actualizar();
        return seRestauro;
    }

    // Dentro de la misma semana
    function mover(id, origen, destino, indiceDestino) {
        const seMovio = moverReceta(id, origen.semana, origen.dia, origen.franja, destino.dia, destino.franja, indiceDestino);
        actualizar();
        return seMovio;
    }

    function elegirPorciones(id, { semana, dia, franja }, porciones) {
        cambiarPorciones(id, semana, dia, franja, porciones);
        actualizar();
    }

    function reemplazar(enSemana, nuevoPlan) {
        guardarPlan(enSemana, nuevoPlan);
        actualizar();
    }

    return { planes, plan: planes[semana] ?? VACIO, asignar, asignarVarios, eliminar, eliminarVarios, restaurar, mover, elegirPorciones, reemplazar };
}
