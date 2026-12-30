import { useState } from "react";
import Modal from "./Modal.jsx";

const RESPUESTAS = [
    ["Las cantidades", "Sumamos lo que piden las recetas de la semana y lo pasamos a lo que se vende. Es aproximado."],
    ["Una porción", "Es la de cada receta. En el plan ponés cuántas comés vos. Para los demás contamos una o, si es chica, como una empanadilla, las mismas que comés vos."],
    ["Seguro ya tenés", "Sal, aceite y otras cosas que suele haber en casa. Si te falta algo, tocá “Me falta”."],
    ["Tu objetivo", "Una estimación con tus datos y tu actividad. No reemplaza a un profesional."],
];

// Enlace en Compras y en Mi progreso: abre las dudas más comunes, todas juntas
export default function ComoFunciona() {
    const [abierto, setAbierto] = useState(false);
    return (
        <>
            <button type="button" className="btn-link como-funciona" onClick={() => setAbierto(true)}>¿Cómo funciona?</button>
            <Modal id="modal-ayuda" abierto={abierto} onCerrar={() => setAbierto(false)} idTitulo="titulo-ayuda" idBotonCerrar="btnCerrarAyuda">
                <h3 id="titulo-ayuda">¿Cómo funciona?</h3>
                <dl>
                    {RESPUESTAS.map(([titulo, texto]) => (
                        <div key={titulo}>
                            <dt>{titulo}</dt>
                            <dd>{texto}</dd>
                        </div>
                    ))}
                </dl>
            </Modal>
        </>
    );
}
