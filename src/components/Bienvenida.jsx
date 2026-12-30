import { useEffect, useRef, useState } from "react";
import Modal from "./Modal.jsx";
import AvisoProfesional from "./AvisoProfesional.jsx";
import CampoPerfil from "./CamposPerfil.jsx";
import BarrasMacros, { NumeroAnimado } from "./BarrasMacros.jsx";
import { mostrarErrores } from "../lib/errores.js";
import { conPesoNuevo, filasMacros, validarPerfil, valoresIniciales } from "../lib/macros.js";

const PASOS = [
    { titulo: "Contanos sobre vos", campos: ["sexo", "edad"] },
    { titulo: "Tu altura y tu peso", campos: ["altura", "peso"] },
    { titulo: "Tu actividad y tu meta", campos: ["actividad", "meta"] },
];

// Se abre desde la tarjeta del plan: pide los datos del perfil en tres pasos que se deslizan de costado
// y termina mostrando el objetivo calculado. Si se cierra antes, la tarjeta sigue ahí y no se pierde lo cargado
export default function Bienvenida({ abierta, objetivo, ultimoPeso, onGuardar, onCerrar }) {
    const [paso, setPaso] = useState(0);
    // Paso que se va mientras entra el nuevo, y hacia dónde se mueven ("adelante" o "atras")
    const [saliente, setSaliente] = useState(null);
    const [direccion, setDireccion] = useState("adelante");
    const [terminada, setTerminada] = useState(false);
    const [valores, setValores] = useState(() => valoresIniciales({ peso: ultimoPeso }));
    const [pesoAnterior, setPesoAnterior] = useState(ultimoPeso);
    const [errores, setErrores] = useState({});
    const tituloPaso = useRef(null);
    const tituloFinal = useRef(null);
    const { campos } = PASOS[paso];
    const esUltimo = paso === PASOS.length - 1;

    // Al cambiar de paso, el foco va al título del paso nuevo (no en el primero: ahí lo toma el diálogo)
    const pasoAnterior = useRef(paso);
    useEffect(() => {
        if (pasoAnterior.current !== paso) tituloPaso.current?.focus();
        pasoAnterior.current = paso;
    }, [paso]);

    useEffect(() => {
        if (terminada) tituloFinal.current?.focus();
    }, [terminada]);

    if (ultimoPeso !== pesoAnterior) {
        setPesoAnterior(ultimoPeso);
        setValores(actuales => conPesoNuevo(actuales, pesoAnterior, ultimoPeso));
    }

    function cambiar(campo, valor) {
        setValores({ ...valores, [campo]: valor });
        setErrores({ ...errores, [campo]: undefined });
    }

    function irAPaso(nuevo) {
        setDireccion(nuevo > paso ? "adelante" : "atras");
        setSaliente(paso);
        setPaso(nuevo);
    }

    function avanzar(e) {
        e.preventDefault();
        const delPaso = Object.fromEntries(campos.map(campo => [campo, valores[campo]]));
        const resultado = validarPerfil(delPaso);
        if (Object.keys(resultado.errores).length > 0) {
            mostrarErrores(e.currentTarget, () => setErrores(resultado.errores));
            return;
        }
        if (!esUltimo) {
            irAPaso(paso + 1);
            return;
        }
        onGuardar(validarPerfil(valores).valores);
        setTerminada(true);
    }

    if (terminada && objetivo != null) {
        return (
            <Modal id="modal-bienvenida" abierto={abierta} onCerrar={onCerrar} idTitulo="titulo-bienvenida" idBotonCerrar="btnCerrarBienvenida">
                <div className="bienvenida-final">
                    <h3 id="titulo-bienvenida" ref={tituloFinal} tabIndex={-1}>¡Listo! Tu objetivo diario</h3>
                    <p className="objetivo-calorias"><NumeroAnimado valor={objetivo.calorias} /> kcal</p>
                    {objetivo.minimoAplicado && <p className="objetivo-aviso">Ajustamos tu objetivo al mínimo recomendado.</p>}
                    <div className="objetivo-macros">
                        <BarrasMacros filas={filasMacros(objetivo)} />
                    </div>
                    <p className="objetivo-explicacion">Lo podés cambiar cuando quieras en Mi progreso.</p>
                    <AvisoProfesional />
                    <button type="button" className="btn-pill" onClick={onCerrar}>
                        Volver a mi plan <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
                    </button>
                </div>
            </Modal>
        );
    }

    return (
        <Modal id="modal-bienvenida" abierto={abierta} onCerrar={onCerrar} idTitulo="titulo-bienvenida" idBotonCerrar="btnCerrarBienvenida">
            <form onSubmit={avanzar} noValidate>
                <h3 id="titulo-bienvenida">Calculemos tu objetivo</h3>
                {paso === 0 && <p className="bienvenida-intro">Con estos datos estimamos cuántas calorías, proteínas, grasas y carbohidratos necesitás por día.</p>}
                <p className="bienvenida-paso">Paso {paso + 1} de {PASOS.length}</p>
                <div className="bienvenida-avance" aria-hidden="true">
                    {PASOS.map((_, i) => <div key={i} className={i <= paso ? "hecho" : ""}><span></span></div>)}
                </div>
                <div className="bienvenida-pasos">
                    {/* El paso que se va queda encima mientras se desliza; no se puede usar ni se lee */}
                    {saliente != null && (
                        <div
                            key={`sale-${saliente}`}
                            className={`bienvenida-paso-contenido sale-${direccion}`}
                            aria-hidden="true"
                            inert
                            onAnimationEnd={e => { if (e.target === e.currentTarget) setSaliente(null); }}
                        >
                            <ContenidoPaso indice={saliente} idFormulario="bienvenida-sale" valores={valores} errores={{}} onCambiar={() => {}} />
                        </div>
                    )}
                    <div key={`paso-${paso}`} className={`bienvenida-paso-contenido ${saliente != null ? `entra-${direccion}` : ""}`}>
                        <ContenidoPaso indice={paso} refTitulo={tituloPaso} idFormulario="bienvenida" valores={valores} errores={errores} onCambiar={cambiar} />
                    </div>
                </div>
                {esUltimo && <p className="bienvenida-intro">Al guardar tus datos, aceptás que los usemos para calcular tu objetivo.</p>}
                <div className="bienvenida-acciones">
                    {paso > 0 && <button type="button" className="btn-secundario" onClick={() => irAPaso(paso - 1)}>Atrás</button>}
                    <button type="submit" className="btn-principal">{esUltimo ? "Calcular mi objetivo" : "Siguiente"}</button>
                </div>
            </form>
        </Modal>
    );
}

function ContenidoPaso({ indice, refTitulo, idFormulario, valores, errores, onCambiar }) {
    const { titulo, campos } = PASOS[indice];
    return (
        <>
            <h4 ref={refTitulo} tabIndex={refTitulo ? -1 : undefined} className="bienvenida-titulo-paso">{titulo}</h4>
            <div className="campos-perfil">
                {campos.map(campo => (
                    <CampoPerfil key={campo} campo={campo} idFormulario={idFormulario} valores={valores} errores={errores} onCambiar={onCambiar} />
                ))}
            </div>
        </>
    );
}
