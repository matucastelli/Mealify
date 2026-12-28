import { useState } from "react";
import Modal from "./Modal.jsx";
import { describirPerdidas } from "../lib/migracion.js";

const OPCIONES = [
    { valor: "cuenta", nombre: "El de tu cuenta", boton: "Usar el plan de mi cuenta" },
    { valor: "dispositivo", nombre: "El de este dispositivo", boton: "Usar el de este dispositivo" },
];

function describirPlan({ recetas, simples, semanas, dias }) {
    const total = recetas + simples;
    const nombre = simples > 0 ? "comida" : "receta";
    return `${total} ${nombre}${total === 1 ? "" : "s"} · ${dias || `${semanas} semanas`}`;
}

// Al entrar con datos en el dispositivo y en la cuenta. Sin planes para elegir, solo informa qué
// se borra. Cerrarla cancela el ingreso: no se borra nada
export default function ModalMigracion({ planes, perdidas, onElegir, onCancelar }) {
    const [elegido, setElegido] = useState("cuenta");
    const [error, setError] = useState();
    const [guardando, setGuardando] = useState(false);
    const textoBoton = planes ? OPCIONES.find(opcion => opcion.valor === elegido).boton : "Usar los datos de mi cuenta";
    const textoPerdidas = describirPerdidas(perdidas, elegido);

    async function enviar(e) {
        e.preventDefault();
        if (guardando) return;
        setGuardando(true);
        setError(undefined);
        try {
            await onElegir(elegido);
        } catch {
            setError("No pudimos guardar los datos en tu cuenta. Probá de nuevo: no se borró nada.");
            setGuardando(false);
        }
    }

    return (
        // Mientras se guarda no se puede cancelar: no se sabría con qué plan quedó la cuenta
        <Modal id="modal-migracion" abierto onCerrar={() => { if (!guardando) onCancelar(); }} idTitulo="titulo-migracion" idBotonCerrar="btnCerrarMigracion">
            <h3 id="titulo-migracion">{planes ? "¿Con qué plan seguimos?" : "Ya tenés datos en tu cuenta"}</h3>
            <p className="ingreso-texto">{planes ? planes.cuenta.semanas === 1
                ? "Tu cuenta y este dispositivo tienen planes distintos para la misma semana."
                : "Tu cuenta y este dispositivo tienen planes distintos para las mismas semanas." : "Vamos a seguir con lo que tenés guardado ahí."}</p>
            <form onSubmit={enviar}>
                {planes && (
                    <fieldset className="opciones-lista">
                        <legend className="sr-only">Plan</legend>
                        {OPCIONES.map(({ valor, nombre }) => (
                            <label key={valor} className={valor === elegido ? "elegida" : ""}>
                                <input type="radio" name="plan-migracion" value={valor} checked={valor === elegido} onChange={() => setElegido(valor)} />
                                <span>
                                    <strong>{nombre}</strong>
                                    <span className="opcion-detalle">{describirPlan(planes[valor])}</span>
                                </span>
                            </label>
                        ))}
                    </fieldset>
                )}
                <p className="migracion-nota">
                    Los favoritos se suman. {planes && "Tu perfil y tu peso quedan como en tu cuenta. "}
                    {textoPerdidas && <>Lo que está solo en este dispositivo se borra: <strong>{textoPerdidas}</strong>.</>}
                </p>
                {error && <p className="mensaje-error" role="alert">{error}</p>}
                <button type="submit" className="btn-principal" aria-busy={guardando}>{guardando ? "Un momento…" : textoBoton}</button>
            </form>
        </Modal>
    );
}
