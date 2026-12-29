import { useRef, useState } from "react";
import AvisoRevisar from "./AvisoRevisar.jsx";
import AyudaIngrediente from "./AyudaIngrediente.jsx";
import OpcionesAlergias from "./OpcionesAlergias.jsx";
import { esOtra, LARGO_INGREDIENTE, MAXIMO_OTRAS, nombrarAlergias, nombreAlergia } from "../lib/alergias.js";

// Cada una se guarda al tocarla. Las que no están en la lista se escriben con "+ Otra"
export default function TarjetaAlergias({ alergias, onAlternar, onSumar, onAviso }) {
    const [escribiendo, setEscribiendo] = useState(false);
    const [texto, setTexto] = useState("");
    const [completo, setCompleto] = useState(false);
    const campo = useRef(null);
    const botonOtra = useRef(null);

    function agregar(e) {
        e.preventDefault();
        const resultado = onSumar(texto);
        setCompleto(resultado.completo);
        // Sin nada para sumar, o sin lugar: se puede corregir lo escrito
        if (resultado.completo || resultado.escritas.length === 0) {
            campo.current.focus();
            return;
        }
        const { escritas, nuevas } = resultado;
        onAviso({ texto: nuevas.length > 0 ? `Sumamos ${nombrarAlergias(nuevas)} a tus alergias` : `Ya tenías ${nombrarAlergias(escritas)} en tus alergias` });
        cerrar();
    }

    // El campo desaparece: el foco vuelve al botón que lo abrió
    function cerrar() {
        setTexto("");
        setCompleto(false);
        setEscribiendo(false);
        botonOtra.current.focus();
    }

    function sacar(valor) {
        const nombre = nombrarAlergias([valor]);
        onAlternar(valor);
        botonOtra.current.focus();
        onAviso({
            texto: `Sacamos ${nombre} de tus alergias`,
            accion: { texto: "Deshacer", onClick: () => { onSumar(nombre); botonOtra.current?.focus(); } },
        });
    }

    return (
        <div className="tarjeta-progreso tarjeta-alergias">
            <h3 id="titulo-alergias">Mis alergias</h3>
            <p className="datos-intro">Las sacamos de todas tus búsquedas. Son opcionales: al marcarlas aceptás que las guardemos para esto.</p>
            <OpcionesAlergias idTitulo="titulo-alergias" elegidas={alergias} onAlternar={onAlternar}>
                {alergias.filter(esOtra).map(valor => (
                    <button key={valor} type="button" className="btn-filtro elegido" aria-label={`Sacar ${nombrarAlergias([valor])} de mis alergias`} onClick={() => sacar(valor)}>
                        {nombreAlergia(valor)} <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                ))}
                <button ref={botonOtra} type="button" className="btn-filtro btn-otra" aria-expanded={escribiendo} onClick={() => escribiendo ? cerrar() : setEscribiendo(true)}>
                    <i className="fa-solid fa-plus" aria-hidden="true"></i> Otra
                </button>
            </OpcionesAlergias>
            {escribiendo && (
                <form className="filtros-ingrediente" onSubmit={agregar}>
                    <div>
                        <input
                            ref={campo}
                            autoFocus
                            type="text"
                            aria-label="Otra alergia"
                            aria-describedby="ayuda-otra-alergia"
                            aria-invalid={completo}
                            placeholder="Ej.: kiwi"
                            maxLength={LARGO_INGREDIENTE}
                            autoComplete="off"
                            enterKeyHint="done"
                            value={texto}
                            onChange={e => setTexto(e.target.value)}
                        />
                        <button type="submit" className="btn-filtro">Agregar</button>
                    </div>
                    {completo && <p className="filtros-ayuda filtros-completo" role="alert">Podés agregar hasta {MAXIMO_OTRAS}. Sacá alguna para sumar otra.</p>}
                    <AyudaIngrediente id="ayuda-otra-alergia" />
                </form>
            )}
            <AvisoRevisar />
        </div>
    );
}
