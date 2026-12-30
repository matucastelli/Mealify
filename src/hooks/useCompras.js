import { useEffect, useRef, useState } from "react";
import { getCompras, getComprasPorSemana, toggleCompra, pasarCompras, mostrarCompras, sacarDeFaltan, borrarCompras, guardarCompras, getPersonas, guardarPersonas, agregarPropio, cambiarPropios, clavePropia, esPropia, getAgregados, quitarPropio, reponerPropio } from "../lib/storage.js";
import { revisarComprados } from "../lib/listaCompras.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

const NADA = { marcadas: [], ocultas: [] };
const SIN_FALTAN = [];
const SIN_COMPRAR = new Map();
const SIN_PROPIOS = [];

// Lo tildado, lo limpiado, lo que falta de lo que se suele tener en casa y lo agregado a mano (`propios`), de la semana
// que se ve. `marcadas` y `ocultas` son solo de las recetas: las de `propios` van en su `estado`
export function useCompras(usuarioId, semana) {
    const [compras, setCompras] = useState(getComprasPorSemana);
    const [agregados, setAgregados] = useState(getAgregados);
    const [personas, setPersonas] = useState(getPersonas);
    // Cuánto se compró de cada cosa en cada semana: { [semana]: Map de clave → { totales, comprar,
    // estado } }. Solo mientras la app está abierta, para saber qué dejó de alcanzar
    const [compradoPorSemana, setCompradoPorSemana] = useState({});
    const { marcadas, ocultas, faltan = SIN_FALTAN } = compras[semana] ?? NADA;
    const propios = agregados[semana] ?? SIN_PROPIOS;
    const comprado = compradoPorSemana[semana] ?? SIN_COMPRAR;
    const faltaMas = [...comprado.keys()].filter(clave => !marcadas.includes(clave) && !ocultas.includes(clave));

    useDatosTraidos(() => {
        const traidas = getComprasPorSemana();
        // Lo que se destildó en otro dispositivo no se vuelve a tildar solo
        const tildada = ({ marcadas, ocultas } = NADA, clave) => marcadas.includes(clave) || ocultas.includes(clave);
        setCompradoPorSemana(actual => Object.fromEntries(Object.entries(actual).map(([enSemana, anotado]) => [
            enSemana,
            new Map([...anotado].filter(([clave]) => !tildada(compras[enSemana], clave) || tildada(traidas[enSemana], clave))),
        ])));
        setCompras(traidas);
        setAgregados(getAgregados());
        setPersonas(getPersonas());
    });

    // Con otra cuenta es otra lista
    useEffect(() => setCompradoPorSemana({}), [usuarioId]);

    function actualizar() {
        setCompras(getComprasPorSemana());
        setAgregados(getAgregados());
        guardarEnCuenta();
    }

    function olvidarComprado(claves, enSemana = semana) {
        setCompradoPorSemana(actual => ({
            ...actual,
            [enSemana]: new Map([...(actual[enSemana] ?? [])].filter(([clave]) => !claves.includes(clave))),
        }));
    }

    function alternarCompra({ clave, esDespensa }) {
        if (esPropia(clave)) {
            const propio = propios.find(({ nombre }) => clavePropia(nombre) === clave);
            cambiarPropios(semana, [clave], propio.estado === "marcada" ? "pendiente" : "marcada");
        } else if (marcadas.includes(clave)) mostrarCompras(semana, [clave], esDespensa ? [clave] : []);
        else toggleCompra(semana, clave);
        olvidarComprado([clave]);
        actualizar();
    }

    function anotarQueFalta(clave) {
        mostrarCompras(semana, [clave], [clave]);
        actualizar();
    }

    function anotarQueHay(clave, enSemana) {
        sacarDeFaltan(enSemana, clave);
        actualizar();
    }

    // `destino`: "marcadas" u "ocultas"
    function pasar(claves, destino, enSemana = semana) {
        pasarCompras(enSemana, claves.filter(clave => !esPropia(clave)), destino);
        cambiarPropios(enSemana, claves.filter(esPropia), destino === "ocultas" ? "oculta" : "marcada");
        actualizar();
    }

    // Vuelven a pendientes (por ejemplo, al sumar una receta a una semana que no se está viendo)
    function mostrar(claves, enSemana, aFaltan) {
        mostrarCompras(enSemana, claves.filter(clave => !esPropia(clave)), aFaltan);
        cambiarPropios(enSemana, claves.filter(esPropia), "pendiente");
        olvidarComprado(claves, enSemana);
        actualizar();
    }

    // Devuelve false si ya estaba
    function agregar(nombre) {
        const seAgrego = agregarPropio(semana, nombre);
        if (seAgrego) actualizar();
        return seAgrego;
    }

    // Devuelve cómo volver a ponerlo
    function quitar(clave) {
        const propio = propios.find(({ nombre }) => clavePropia(nombre) === clave);
        quitarPropio(semana, clave);
        actualizar();
        return () => {
            reponerPropio(semana, propio);
            actualizar();
        };
    }

    // Lo agregado a mano no sale de las recetas: queda
    function borrar(enSemana) {
        borrarCompras(enSemana);
        setCompradoPorSemana(actual => ({ ...actual, [enSemana]: new Map() }));
        actualizar();
    }

    function reponer(enSemana, anteriores) {
        guardarCompras(enSemana, anteriores);
        actualizar();
    }

    function cambiarPersonas(cantidad) {
        guardarPersonas(cantidad);
        setPersonas(cantidad);
        guardarEnCuenta();
    }

    // Con todas las recetas de la semana cargadas: lo tildado o limpiado que ya no alcanza vuelve a
    // pendientes, y si vuelve a alcanzar se tilda solo. Devuelve cuántas cosas de la lista quedan sin
    // alcanzar, o null si no cambió nada
    function revisar(ingredientes) {
        const revision = revisarComprados({ ingredientes, marcadas, ocultas, comprado });
        if (revision.comprado !== comprado) setCompradoPorSemana(actual => ({ ...actual, [semana]: revision.comprado }));
        if (revision.faltan.length + revision.alcanzan.length === 0) return null;
        if (revision.faltan.length > 0) {
            const deDespensa = ingredientes.filter(({ esDespensa }) => esDespensa).map(({ clave }) => clave);
            mostrarCompras(semana, revision.faltan, revision.faltan.filter(clave => deDespensa.includes(clave)));
        }
        if (revision.alcanzan.length > 0) tildar(semana, revision.alcanzan, revision.comprado);
        actualizar();
        return ingredientes.filter(({ clave }) =>
            revision.faltan.includes(clave) || (faltaMas.includes(clave) && !revision.alcanzan.includes(clave)),
        ).length;
    }

    // "Deshacer": se da por comprado lo que hace falta ahora. En un ref, porque el aviso queda
    // abierto mientras se sigue cambiando la cantidad
    const volverATildar = useRef(null);
    volverATildar.current = () => {
        tildar(semana, faltaMas, comprado);
        // Al revisar se anota de nuevo, con la cantidad de ahora
        olvidarComprado(faltaMas);
        actualizar();
    };

    return { marcadas, ocultas, faltan, propios, personas, agregar, quitar, alternarCompra, anotarQueFalta, anotarQueHay, pasar, mostrar, borrar, reponer, cambiarPersonas, revisar, faltaMas, volverATildar: () => volverATildar.current() };
}

// Las deja como estaban: tildadas o limpiadas
function tildar(semana, claves, comprado) {
    const { marcadas, ocultas, faltan } = getCompras(semana);
    const conEstado = estado => claves.filter(clave => comprado.get(clave)?.estado === estado);
    guardarCompras(semana, {
        marcadas: [...new Set([...marcadas, ...conEstado("marcada")])],
        ocultas: [...new Set([...ocultas, ...conEstado("oculta")])],
        faltan,
    });
}
