import { ALERGIAS, nombreAlergia } from "../lib/alergias.js";
import OpcionFiltro from "./OpcionFiltro.jsx";

// Un botón por alergia, en Mi progreso y en los filtros de Buscar. `otras`: las escritas que también se
// prenden y se apagan
export default function OpcionesAlergias({ idTitulo, elegidas, otras = [], onAlternar, children }) {
    return (
        <div className="opciones-filtro" role="group" aria-labelledby={idTitulo}>
            {[...ALERGIAS.map(({ valor }) => valor), ...otras].map(valor => (
                <OpcionFiltro key={valor} elegida={elegidas.includes(valor)} onClick={() => onAlternar(valor)}>{nombreAlergia(valor)}</OpcionFiltro>
            ))}
            {children}
        </div>
    );
}
