import { useEffect, useState } from "react";
import { estadoReceta, leerReceta, obtenerRecetaCacheada } from "../lib/cacheRecetas.js";

// Devuelve, para los ids pedidos:
//   recetas: Map(id -> receta), con null en las que no existen o fallaron. Las que cargan no están
//   fallidas: Set con los ids que no se pudieron traer, para poder reintentar
//   cargando: falta alguna y es la primera vez que se pide
//   reintentando y reintentar(): vuelve a pedir las fallidas
export function useRecetasDetalle(ids) {
    const [, setVersion] = useState(0);
    const [reintentando, setReintentando] = useState(false);
    const clave = ids.join(",");

    useEffect(() => {
        // Las que fallaron no se piden de nuevo con cada cambio del plan (gastaría cuota): para eso está reintentar()
        const faltantes = clave.split(",").filter(id => id && estadoReceta(id) === "cargando");
        if (faltantes.length === 0) return;

        let cancelado = false;
        // allSettled: aunque falle alguna, se vuelve a renderizar con las que llegaron
        Promise.allSettled(faltantes.map(obtenerRecetaCacheada)).then(() => {
            if (!cancelado) setVersion(v => v + 1);
        });
        return () => { cancelado = true; };
    }, [clave]);

    const conEstado = estado => ids.filter(id => estadoReceta(id) === estado);
    const fallidas = conEstado("fallo");
    const pendientes = [...conEstado("cargando"), ...(reintentando ? fallidas : [])];

    async function reintentar() {
        if (reintentando) return;
        setReintentando(true);
        await Promise.allSettled(fallidas.map(obtenerRecetaCacheada));
        setReintentando(false);
    }

    return {
        recetas: new Map(ids.filter(id => !pendientes.includes(id)).map(id => [id, leerReceta(id) ?? null])),
        fallidas: new Set(reintentando ? [] : fallidas),
        // Al reintentar no cuenta: la lista de compras sigue mostrando los ingredientes que ya tiene
        cargando: conEstado("cargando").length > 0,
        reintentando,
        reintentar,
    };
}
