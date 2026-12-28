import { useEffect, useRef, useState } from "react";
import { getComprasMarcadas, getComprasOcultas, toggleCompra, ocultarComprasMarcadas, mostrarCompras, restaurarCompras, guardarCompras, getPersonas, guardarPersonas } from "../lib/storage.js";
import { revisarComprados } from "../lib/listaCompras.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

export function useCompras(usuarioId) {
    const [marcadas, setMarcadas] = useState(getComprasMarcadas);
    const [ocultas, setOcultas] = useState(getComprasOcultas);
    const [personas, setPersonas] = useState(getPersonas);
    // Para cuántas personas se compró cada cosa: Map de clave → { personas, estado }. Solo mientras
    // la app está abierta, para saber qué dejó de alcanzar y poder volver a tildarlo
    const [compradoPara, setCompradoPara] = useState(() => new Map());
    const faltaMas = [...compradoPara.keys()].filter(clave => !marcadas.includes(clave) && !ocultas.includes(clave));

    useDatosTraidos(() => {
        releer();
        setPersonas(getPersonas());
    });

    // Con otra cuenta es otra lista
    useEffect(() => setCompradoPara(new Map()), [usuarioId]);

    function releer() {
        setMarcadas(getComprasMarcadas());
        setOcultas(getComprasOcultas());
    }

    function actualizar() {
        releer();
        guardarEnCuenta();
    }

    function olvidarComprado(claves) {
        setCompradoPara(actual => new Map([...actual].filter(([clave]) => !claves.includes(clave))));
    }

    function alternarCompra(clave) {
        toggleCompra(clave);
        olvidarComprado([clave]);
        actualizar();
    }

    function limpiarMarcadas() {
        ocultarComprasMarcadas();
        actualizar();
    }

    // Vuelve a mostrar ingredientes ocultos (por ejemplo, al planificar de nuevo una receta)
    function mostrar(claves) {
        mostrarCompras(claves);
        olvidarComprado(claves);
        actualizar();
    }

    function restaurar() {
        restaurarCompras();
        setCompradoPara(new Map());
        actualizar();
    }

    function reponer(compras) {
        guardarCompras(compras);
        actualizar();
    }

    // Lo tildado o limpiado que ya no alcanza vuelve a pendientes, y si vuelve a alcanzar se tilda
    // solo. Devuelve si cambió algo y cuántas cosas quedan sin alcanzar
    function cambiarPersonas(cantidad, comprarPara) {
        const estados = new Map([...ocultas.map(clave => [clave, "oculta"]), ...marcadas.map(clave => [clave, "marcada"])]);
        const revision = revisarComprados({ estados, compradoPara, personas, nuevas: cantidad, comprarPara });
        setCompradoPara(revision.compradoPara);
        if (revision.faltan.length > 0) mostrarCompras(revision.faltan);
        if (revision.alcanzan.length > 0) tildar(revision.alcanzan, revision.compradoPara);
        guardarPersonas(cantidad);
        setPersonas(cantidad);
        actualizar();
        return {
            cambio: revision.faltan.length + revision.alcanzan.length > 0,
            total: faltaMas.length + revision.faltan.length - revision.alcanzan.length,
        };
    }

    // "Deshacer": se da por comprado para las personas de ahora. En un ref, porque el aviso queda
    // abierto mientras se sigue cambiando la cantidad
    const volverATildar = useRef(null);
    volverATildar.current = () => {
        tildar(faltaMas, compradoPara);
        setCompradoPara(new Map([...compradoPara].map(([clave, comprado]) =>
            [clave, faltaMas.includes(clave) ? { ...comprado, personas } : comprado])));
        actualizar();
    };

    // Las deja como estaban: tildadas o limpiadas
    function tildar(claves, comprado) {
        const conEstado = estado => claves.filter(clave => comprado.get(clave)?.estado === estado);
        guardarCompras({
            marcadas: [...new Set([...getComprasMarcadas(), ...conEstado("marcada")])],
            ocultas: [...new Set([...getComprasOcultas(), ...conEstado("oculta")])],
        });
    }

    return { marcadas, ocultas, personas, alternarCompra, limpiarMarcadas, mostrar, restaurar, reponer, cambiarPersonas, faltaMas, volverATildar: () => volverATildar.current() };
}
