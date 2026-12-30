import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { claveDeSemana, comidaEnFrase } from "../lib/semana.js";
import { mostrarErrores } from "../lib/errores.js";
import { formatearNumero } from "../lib/macros.js";
import { MAXIMO_NOMBRE, SIMPLES, buscarSimples, crearSimple, crearSimpleEscrito, validarSimple } from "../lib/simples.js";
import { FranjaSinFiltrar } from "./FranjaAlergias.jsx";
import Modal from "./Modal.jsx";

const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

// "+ Agregar" de desayuno, merienda y colaciones, y "Cargar algo simple" de las otras comidas: elegir de una
// lista con sus calorías o, si no está, escribirla. `onElegir` recibe el item y devuelve false si ya
// estaba en esa comida
export default function ModalSimple({ destino, alergias, onElegir, onElegirReceta, onCerrar }) {
    const [texto, setTexto] = useState("");
    const [escribiendo, setEscribiendo] = useState(false);
    const [repetida, setRepetida] = useState("");
    const buscador = useRef(null);
    const encontradas = buscarSimples(texto);
    const comida = comidaEnFrase(destino, claveDeSemana());

    function elegir({ clave, nombre }) {
        if (!onElegir(crearSimple(clave))) setRepetida(`${nombre} ya está en el ${comida}. Podés cambiar sus porciones en el plan.`);
    }

    // Al volver, el foco queda en el buscador: el botón que se tocó ya no está
    function volverALaLista() {
        flushSync(() => setEscribiendo(false));
        buscador.current.focus();
    }

    return (
        <Modal id="modal-simple" abierto onCerrar={onCerrar} idTitulo="titulo-modal-simple" idBotonCerrar="btnCerrarSimple">
            <h3 id="titulo-modal-simple">{destino.franja === "colaciones" ? "Agregar colación" : `Agregar al ${comida}`}</h3>
            {!escribiendo && <FranjaSinFiltrar alergias={alergias}>Fijate qué tiene cada comida.</FranjaSinFiltrar>}
            {escribiendo ? (
                <FormularioSimple
                    // Lo que se buscó y no estaba ya queda escrito
                    nombreInicial={encontradas.length === 0 ? conMayuscula(texto.trim().slice(0, MAXIMO_NOMBRE)) : ""}
                    onAgregar={onElegir}
                    onVolver={volverALaLista}
                />
            ) : (
                <>
                    <div className="simple-buscador">
                        <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                        <input
                            ref={buscador}
                            type="search"
                            aria-label="Buscar en la lista"
                            placeholder={`Buscá entre ${SIMPLES.length}`}
                            autoComplete="off"
                            value={texto}
                            onChange={e => { setTexto(e.target.value); setRepetida(""); }}
                        />
                    </div>
                    {/* Antes de la lista: con el teclado, después habría que pasar por todas */}
                    <div className="simple-otras simple-antes">
                        <button className="btn-secundario" onClick={() => setEscribiendo(true)}>Escribir otra</button>
                        <button className="btn-secundario" onClick={onElegirReceta}>Elegir una receta</button>
                    </div>
                    {repetida && <p className="mensaje-error" role="alert">{repetida}</p>}
                    <p className="sr-only" role="status">
                        {texto.trim() !== "" && (encontradas.length === 1 ? "1 resultado" : `${encontradas.length} resultados`)}
                    </p>
                    {encontradas.length === 0 ? (
                        <p className="modal-vacio">No está en la lista. La podés escribir vos.</p>
                    ) : (
                        <>
                            {texto.trim() === "" && <h4 className="simple-titulo">Las más comunes</h4>}
                            <ul className="lista-simples">
                                {encontradas.map(simple => (
                                    <li key={simple.clave}>
                                        <button onClick={() => elegir(simple)}>
                                            <span>{simple.nombre}</span>
                                            <span className="simple-calorias">{formatearNumero(simple.calorias)} kcal</span>
                                            <i className="fa-solid fa-plus" aria-hidden="true"></i>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </>
            )}
        </Modal>
    );
}

function FormularioSimple({ nombreInicial, onAgregar, onVolver }) {
    const [datos, setDatos] = useState({ nombre: nombreInicial, calorias: "" });
    const [errores, setErrores] = useState({});

    function cambiar(campo, valor) {
        setDatos({ ...datos, [campo]: valor });
        setErrores({ ...errores, [campo]: undefined });
    }

    function agregar(e) {
        e.preventDefault();
        const { valores, errores: nuevosErrores } = validarSimple(datos);
        if (Object.keys(nuevosErrores).length > 0) {
            mostrarErrores(e.currentTarget, () => setErrores(nuevosErrores));
            return;
        }
        onAgregar(crearSimpleEscrito(valores));
    }

    const campo = (clave) => ({
        id: `simple-${clave}`,
        value: datos[clave],
        autoComplete: "off",
        "aria-invalid": Boolean(errores[clave]),
        "aria-describedby": errores[clave] ? `simple-${clave}-error` : undefined,
        onChange: (e) => cambiar(clave, e.target.value),
    });
    const error = (clave) => errores[clave] && <p id={`simple-${clave}-error`} className="mensaje-error">{errores[clave]}</p>;

    return (
        <form onSubmit={agregar} noValidate>
            <div className="campo-perfil campo-ingreso">
                <label htmlFor="simple-nombre">¿Qué comés?</label>
                <input type="text" autoFocus {...campo("nombre")} />
                {error("nombre")}
            </div>
            <div className="campo-perfil campo-ingreso">
                <label htmlFor="simple-calorias">Calorías (si las sabés)</label>
                <input type="text" inputMode="numeric" {...campo("calorias")} />
                {error("calorias")}
            </div>
            <button type="submit" className="btn-principal">Agregar</button>
            <div className="simple-otras">
                <button type="button" className="btn-link" onClick={onVolver}>Volver a la lista</button>
            </div>
        </form>
    );
}
