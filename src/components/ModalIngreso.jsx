import { useEffect, useRef, useState } from "react";
import Modal from "./Modal.jsx";
import { CampoCodigo, CampoContrasena, CampoEmail, CamposContrasenaNueva } from "./CamposIngreso.jsx";
import {
    cambiarContrasena, confirmarCodigoContrasena, confirmarCuenta, crearCuenta, entrar,
    entrarConGoogle, pedirCodigoContrasena, reenviarCodigoCuenta,
} from "../lib/cuenta.js";
import { obtenerSupabase } from "../lib/supabase.js";
import { mostrarErrores } from "../lib/errores.js";
import { AVISO_CUENTA_CREADA, LARGO_CODIGO, validarCodigo, validarContrasena, validarEmail, validarNuevaYRepetida } from "../lib/ingreso.js";

const TITULOS = {
    entrar: "Entrá a Mealify",
    crear: "Creá tu cuenta",
    recuperar: "Recuperá tu contraseña",
    codigo: "Revisá tu mail",
    nueva: "Elegí tu contraseña nueva",
};

// Con algo pendiente, el título dice para qué es la cuenta
const TITULOS_PENDIENTE = { entrar: "Entrá", crear: "Creá tu cuenta" };

const BOTONES = {
    entrar: "Entrar",
    crear: "Crear cuenta",
    recuperar: "Mandarme el código",
    codigo: "Confirmar",
    nueva: "Guardar y entrar",
};

// Ventana de ingreso. Los pasos posibles son:
//   entrar
//   crear → codigo
//   recuperar → codigo → nueva
// Se monta al abrirse, así siempre arranca de cero. `onListo` recibe el texto del aviso y si la
// cuenta es nueva. `pendiente` es lo que se quiso hacer sin cuenta ({ tipo, receta }), o null. Empieza en
// "crear" con algo pendiente o si se pide con `crear`
export default function ModalIngreso({ pendiente, crear = false, onCerrar, onListo }) {
    const [paso, setPaso] = useState(pendiente || crear ? "crear" : "entrar");
    // Para qué es el código: "crear" o "recuperar"
    const [motivo, setMotivo] = useState(null);
    // Desde dónde se pidió el código: ahí lleva "Volver", con el mail cargado para corregirlo
    const [pasoPrevio, setPasoPrevio] = useState(null);
    const [email, setEmail] = useState("");
    const [contrasena, setContrasena] = useState("");
    const [repetida, setRepetida] = useState("");
    const [codigo, setCodigo] = useState("");
    const [errores, setErrores] = useState({});
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);
    // Si se cierra la ventana en medio de un pedido, la respuesta ya no abre avisos ni cambia de paso
    const montada = useRef(true);
    useEffect(() => {
        montada.current = true;
        // Se baja mientras se escribe. Si no llega, el error sale al enviar
        obtenerSupabase().catch(() => {});
        return () => { montada.current = false; };
    }, []);

    const mail = email.trim();
    const recuperando = motivo === "recuperar" && (paso === "codigo" || paso === "nueva");

    function irA(nuevo) {
        setPaso(nuevo);
        setErrores({});
        setMensaje("");
        setCodigo("");
        // La contraseña escrita solo sirve en su paso; el mail se conserva
        setContrasena("");
        setRepetida("");
    }

    function irAlCodigo(nuevoMotivo) {
        setMotivo(nuevoMotivo);
        setPasoPrevio(paso);
        irA("codigo");
    }

    function terminar(texto, esNueva = false) {
        if (montada.current) onListo(texto, esNueva);
    }

    // Un pedido a la vez; si falla, el mensaje queda en la ventana. Con `formulario`, un código
    // equivocado se marca en su campo
    async function ejecutar(accion, formulario) {
        if (enviando) return;
        setEnviando(true);
        setErrores({});
        setMensaje("");
        try {
            await accion();
        } catch (error) {
            if (formulario && error.codigo === "otp_expired") mostrarErrores(formulario, () => setErrores({ codigo: error.message }));
            else setErrores({ general: error.message });
        } finally {
            setEnviando(false);
        }
    }

    const ACCIONES = {
        async entrar() {
            try {
                await entrar(mail, contrasena);
            } catch (error) {
                if (error.codigo !== "email_not_confirmed") throw error;
                // La cuenta existe pero nunca se confirmó: se le manda otro código
                await reenviarCodigoCuenta(mail);
                irAlCodigo("crear");
                return;
            }
            terminar("Ya entraste a tu cuenta");
        },
        async crear() {
            await crearCuenta(mail, contrasena);
            irAlCodigo("crear");
        },
        async recuperar() {
            await pedirCodigoContrasena(mail);
            irAlCodigo("recuperar");
        },
        async codigo() {
            if (motivo === "crear") {
                await confirmarCuenta(mail, codigo);
                terminar(AVISO_CUENTA_CREADA, true);
            } else {
                await confirmarCodigoContrasena(mail, codigo);
                irA("nueva");
            }
        },
        async nueva() {
            await cambiarContrasena(contrasena);
            terminar("Guardamos tu contraseña nueva");
        },
    };

    function validar() {
        const encontrados = {
            email: ["entrar", "crear", "recuperar"].includes(paso) ? validarEmail(email) : undefined,
            contrasena: paso === "entrar" ? validarContrasena(contrasena) : undefined,
            ...(["crear", "nueva"].includes(paso) && validarNuevaYRepetida(contrasena, repetida)),
            codigo: paso === "codigo" ? validarCodigo(codigo) : undefined,
        };
        return Object.values(encontrados).some(Boolean) ? encontrados : null;
    }

    function enviar(e) {
        e.preventDefault();
        const formulario = e.currentTarget;
        const encontrados = validar();
        if (encontrados) {
            mostrarErrores(formulario, () => {
                setErrores(encontrados);
                setMensaje("");
            });
            return;
        }
        ejecutar(ACCIONES[paso], formulario);
    }

    function reenviar() {
        ejecutar(async () => {
            await (motivo === "crear" ? reenviarCodigoCuenta(mail) : pedirCodigoContrasena(mail));
            setMensaje("Te mandamos otro código.");
        });
    }

    function cambiar(campo, setCampo) {
        return valor => {
            setCampo(valor);
            setErrores({ ...errores, [campo]: undefined, general: undefined });
        };
    }

    return (
        <Modal id="modal-ingreso" abierto onCerrar={onCerrar} idTitulo="titulo-ingreso" idBotonCerrar="btnCerrarIngreso">
            {recuperando && <p className="ingreso-paso">Paso {paso === "codigo" ? 1 : 2} de 2</p>}
            <h3 id="titulo-ingreso">
                {pendiente && TITULOS_PENDIENTE[paso] ? (
                    <>
                        {TITULOS_PENDIENTE[paso]} para {pendiente.tipo === "plan" ? "agregar" : "guardar"}{" "}
                        <em>{pendiente.receta.title}</em> {pendiente.tipo === "plan" ? "a tu plan" : "en favoritos"}
                    </>
                ) : TITULOS[paso]}
            </h3>
            {paso === "entrar" && <p className="ingreso-texto">Tu plan y tus favoritos, en todos tus dispositivos.</p>}
            {/* Arriba, porque en el celular el final de este paso no se ve sin deslizar */}
            {paso === "crear" && (
                <p className="ingreso-texto">¿Ya tenés cuenta? <button type="button" className="btn-link" onClick={() => irA("entrar")}>Entrá</button></p>
            )}
            {paso === "recuperar" && <p className="ingreso-texto">Escribí tu mail y te mandamos un código para elegir una nueva.</p>}
            {paso === "codigo" && (
                <p id="ingreso-codigo-texto" className="ingreso-texto">
                    Mandamos un código de {LARGO_CODIGO} números a <strong>{mail}</strong>
                </p>
            )}

            {(paso === "entrar" || paso === "crear") && (
                <>
                    <button type="button" className="btn-google" onClick={() => ejecutar(entrarConGoogle)}>
                        <i className="fa-brands fa-google" aria-hidden="true"></i> Continuar con Google
                    </button>
                    <p className="ingreso-separador"><span>o con tu mail</span></p>
                </>
            )}

            {/* La key vuelve a armar el formulario en cada paso: el foco va al primer campo */}
            <form key={paso} onSubmit={enviar} noValidate>
                {["entrar", "crear", "recuperar"].includes(paso) && (
                    <CampoEmail valor={email} error={errores.email} autoFocus={paso !== "entrar"} onCambiar={cambiar("email", setEmail)} />
                )}
                {paso === "entrar" && (
                    <CampoContrasena valor={contrasena} error={errores.contrasena} onCambiar={cambiar("contrasena", setContrasena)} />
                )}
                {(paso === "crear" || paso === "nueva") && (
                    <CamposContrasenaNueva
                        etiqueta={paso === "nueva" ? "Contraseña nueva" : undefined}
                        autoFocus={paso === "nueva"}
                        contrasena={contrasena}
                        repetida={repetida}
                        errores={errores}
                        onContrasena={cambiar("contrasena", setContrasena)}
                        onRepetida={cambiar("repetida", setRepetida)}
                    />
                )}
                {paso === "codigo" && (
                    <CampoCodigo valor={codigo} error={errores.codigo} idDescripcion="ingreso-codigo-texto" onCambiar={cambiar("codigo", setCodigo)} />
                )}
                <div role="alert">{errores.general && <p className="mensaje-error">{errores.general}</p>}</div>
                <div role="status">{mensaje && <p className="ingreso-mensaje">{mensaje}</p>}</div>
                {/* Sin `disabled` mientras se envía: un botón deshabilitado pierde el foco */}
                <button type="submit" className="btn-principal" aria-busy={enviando}>
                    {enviando ? "Un momento…" : BOTONES[paso]}
                </button>
            </form>

            {paso === "entrar" && (
                <>
                    <button type="button" className="btn-link ingreso-link" onClick={() => irA("recuperar")}>¿Olvidaste tu contraseña?</button>
                    <p className="ingreso-cambio">¿No tenés cuenta? <button type="button" className="btn-link" onClick={() => irA("crear")}>Creá una</button></p>
                    <p className="ingreso-ayuda">Si entrás con Google por primera vez, creamos tu cuenta y aceptás los <LinkTerminos />. <LinkPrivacidad /></p>
                </>
            )}
            {paso === "crear" && (
                <p className="ingreso-ayuda">
                    Al crear tu cuenta aceptás los <LinkTerminos />. Guardamos tu mail y lo que cargues en la app, y podés borrarlo todo cuando quieras. <LinkPrivacidad />
                </p>
            )}
            {paso === "recuperar" && (
                <button type="button" className="btn-link ingreso-link" onClick={() => irA("entrar")}>Volver</button>
            )}
            {paso === "codigo" && (
                <>
                    <button type="button" className="btn-link ingreso-link" onClick={reenviar}>Reenviar código</button>
                    <p className="ingreso-ayuda">
                        {motivo === "crear"
                            ? "¿No te llegó? Mirá en el correo no deseado. Si ya tenías cuenta, probá con Google o recuperá tu contraseña."
                            : "¿No te llegó? Mirá en el correo no deseado y fijate que el mail esté bien escrito."}
                    </p>
                    <button type="button" className="btn-link ingreso-link" onClick={() => irA(pasoPrevio)}>Volver</button>
                </>
            )}
        </Modal>
    );
}

// En otra pestaña, para no perder lo que se estaba escribiendo
function LinkTerminos() {
    return <a href="/terminos.html" target="_blank" rel="noopener noreferrer">Términos de uso</a>;
}

function LinkPrivacidad() {
    return <a href="/privacidad.html" target="_blank" rel="noopener noreferrer">Privacidad</a>;
}
