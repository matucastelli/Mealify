import { useState } from "react";
import { getFavoritos, toggleFavorito } from "../lib/storage.js";
import { guardarEnCuenta, useDatosTraidos } from "./useSincronizacion.js";

export function useFavoritos() {
    const [favoritos, setFavoritos] = useState(getFavoritos);

    useDatosTraidos(() => setFavoritos(getFavoritos()));

    function alternarFavorito(receta) {
        toggleFavorito(receta);
        setFavoritos(getFavoritos());
        guardarEnCuenta();
    }

    return { favoritos, alternarFavorito };
}
