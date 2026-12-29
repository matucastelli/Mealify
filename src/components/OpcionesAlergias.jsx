import { ALERGIAS } from "../lib/alergias.js";
import OpcionFiltro from "./OpcionFiltro.jsx";

// Un botón por alergia, en Mi progreso y en los filtros de Buscar
export default function OpcionesAlergias({ idTitulo, elegidas, onAlternar }) {
    return (
        <div className="opciones-filtro" role="group" aria-labelledby={idTitulo}>
            {ALERGIAS.map(({ valor, nombre }) => (
                <OpcionFiltro key={valor} elegida={elegidas.includes(valor)} onClick={() => onAlternar(valor)}>{nombre}</OpcionFiltro>
            ))}
        </div>
    );
}
