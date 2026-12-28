import { useState } from "react";
import { agregarFavorito, getFavoritos, toggleFavorito } from "../lib/storage.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

export function useFavoritos() {
    const [favoritos, setFavoritos] = useState(getFavoritos);

    useDatosTraidos(() => setFavoritos(getFavoritos()));

    function actualizar() {
        setFavoritos(getFavoritos());
        guardarEnCuenta();
    }

    function alternarFavorito(receta) {
        toggleFavorito(receta);
        actualizar();
    }

    // Devuelve false si ya estaba
    function restaurarFavorito(receta) {
        const seAgrego = agregarFavorito(receta);
        actualizar();
        return seAgrego;
    }

    return { favoritos, alternarFavorito, restaurarFavorito };
}
