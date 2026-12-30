import { useEffect, useState } from "react";
import { buscarRecetas } from "../lib/api.js";
import { conSugerencia, filtrosElegidos, parametrosDeFiltros, repartirAlergias, SIN_FILTROS } from "../lib/filtros.js";

const CANTIDAD_INICIAL = 4;

// Las primeras de una búsqueda sin texto. Cambian cada día y son las mismas para todos: la CDN las guarda, así casi no
// gastan cuota
async function cargarIniciales(alergias) {
    const desde = (new Date().getDate() % 5) * 10;
    const { recetas } = await buscarRecetas("", desde, parametrosDeFiltros(SIN_FILTROS, alergias));
    return recetas.slice(0, CANTIDAD_INICIAL);
}

// Las recetas de Buscar para lo que hay elegido: `termino`, `filtros`, las `alergias` propias y `franja` (la comida
// del plan para la que se elige, o null). Se piden solas cuando algo cambia y Buscar está a la vista (`activa`), y
// quedan en memoria: al volver a una búsqueda se ve igual, sin gastar cuota.
//   inicial: no hay nada elegido, y se ven algunas recetas para empezar
//   estado: "inicial", "buscando", "listo", "error" o "sinConexion"
//   cargando: todavía no llegaron, también las primeras
export function useBusqueda({ activa, termino, filtros, alergias, franja, alFallarMas }) {
    const [pedidas, setPedidas] = useState({});
    const [cargandoMas, setCargandoMas] = useState(false);

    const inicial = termino === "" && franja == null && filtrosElegidos(filtros, alergias).length === 0;
    const parametros = parametrosDeFiltros(termino === "" && franja != null ? conSugerencia(filtros, franja) : filtros, alergias);
    const clave = JSON.stringify([inicial, termino, parametros]);
    const { estado = "buscando", recetas = [], total = 0 } = pedidas[clave] ?? {};
    const fallo = estado === "error" || estado === "sinConexion";

    const anotar = (datos) => setPedidas(anteriores => ({ ...anteriores, [clave]: { ...anteriores[clave], ...datos } }));

    async function pedir() {
        anotar({ estado: "buscando" });
        try {
            const resultado = inicial
                ? { recetas: await cargarIniciales(repartirAlergias(filtros, alergias).aplicadas) }
                : await buscarRecetas(termino, 0, parametros);
            anotar({ estado: "listo", ...resultado });
        } catch (error) {
            // Error de red o del servidor: no es lo mismo que "no hay resultados"
            anotar({ estado: error.sinConexion ? "sinConexion" : "error" });
        }
    }

    // Lo que falló se vuelve a pedir al volver
    useEffect(() => {
        const pedida = pedidas[clave]?.estado;
        if (activa && pedida !== "listo" && pedida !== "buscando") pedir();
    }, [activa, clave]);

    // Devuelve true si llegaron más. Una receta puede venir repetida si cambió el orden
    async function verMas() {
        if (cargandoMas) return false;
        setCargandoMas(true);
        try {
            const resultado = await buscarRecetas(termino, recetas.length, parametros);
            const nuevas = resultado.recetas.filter(({ id }) => !recetas.some(receta => receta.id === id));
            // Si no vino ninguna nueva, no quedan más: el botón se va
            anotar({ recetas: [...recetas, ...nuevas], total: nuevas.length > 0 ? resultado.total : recetas.length });
            return nuevas.length > 0;
        } catch {
            alFallarMas();
            return false;
        } finally {
            setCargandoMas(false);
        }
    }

    return { inicial, estado: inicial && !fallo ? "inicial" : estado, cargando: estado === "buscando", recetas, total, cargandoMas, verMas, reintentar: pedir };
}
