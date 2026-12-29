import { useEffect, useState } from "react";
import { buscarRecetas, obtenerRecetasRandom } from "../lib/api.js";
import { conSugerencia, filtrosElegidos, parametrosDeFiltros, repartirAlergias, SIN_FILTROS } from "../lib/filtros.js";
import { lugarDesdeHash } from "../lib/ruta.js";
import { getAlergias } from "../lib/storage.js";

const CANTIDAD_INICIAL = 4;

// Las recetas al azar no se pueden pedir sin una alergia. Son las primeras de una búsqueda sin texto: cambian
// cada día y la CDN las guarda, así casi no gastan cuota
async function cargarInicialesSin(alergias) {
    const desde = (new Date().getDate() % 5) * 10;
    const { recetas } = await buscarRecetas("", desde, parametrosDeFiltros(SIN_FILTROS, alergias));
    return recetas.slice(0, CANTIDAD_INICIAL);
}

async function cargarRecetasIniciales() {
    const claveCache = "recetasIniciales";
    const recetasGuardadas = JSON.parse(sessionStorage.getItem(claveCache) ?? "[]");
    if (recetasGuardadas.length > 0) {
        return recetasGuardadas;
    }
    const recetasRandoms = await obtenerRecetasRandom(CANTIDAD_INICIAL);
    // Si la API no devolvió nada no se guarda la lista vacía, así se reintenta en la próxima carga
    if (recetasRandoms.length > 0) {
        sessionStorage.setItem(claveCache, JSON.stringify(recetasRandoms));
    }
    return recetasRandoms;
}

const recetasIniciales = new Map();

// Un pedido por cada lista de alergias. Si el anterior falló, se vuelve a intentar
function obtenerRecetasIniciales(alergias) {
    const clave = alergias.join();
    const cargar = () => alergias.length > 0 ? cargarInicialesSin(alergias) : cargarRecetasIniciales();
    const promesa = recetasIniciales.get(clave)?.catch(cargar) ?? cargar();
    // Evita el aviso de "promesa rechazada sin manejar" si falla antes de que alguien la espere
    promesa.catch(() => {});
    recetasIniciales.set(clave, promesa);
    return promesa;
}

// Se piden apenas carga la página, mientras el usuario todavía está en la landing. Si la dirección ya trae una
// búsqueda, no hacen falta
if (!lugarDesdeHash(window.location.hash)?.termino) obtenerRecetasIniciales(getAlergias());

// Las recetas de Buscar para lo que hay elegido: `termino`, `filtros`, las `alergias` propias y `franja` (la comida
// del plan para la que se elige, o null). Se piden solas cuando algo cambia y Buscar está a la vista (`activa`), y
// quedan en memoria: al volver a una búsqueda se ve igual, sin gastar cuota.
//   inicial: no hay nada elegido, y se ven unas recetas al azar
//   estado: "inicial", "buscando", "listo", "error" o "sinConexion"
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
                ? { recetas: await obtenerRecetasIniciales(repartirAlergias(filtros, alergias).aplicadas) }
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

    return { inicial, estado: inicial && !fallo ? "inicial" : estado, recetas, total, cargandoMas, verMas, reintentar: pedir };
}
