import { useEffect, useRef, useState } from "react";

function Inicial({ usuario }) {
    return <span className="cuenta-inicial" aria-hidden="true">{usuario.email[0].toUpperCase()}</span>;
}

function OpcionesCuenta({ usuario, onCambiarContrasena, onSalir, onBorrar }) {
    return (
        <>
            {usuario.tieneContrasena && (
                <button className="cuenta-opcion" onClick={onCambiarContrasena}>
                    <i className="fa-solid fa-lock" aria-hidden="true"></i> Cambiar contraseña
                </button>
            )}
            <button className="cuenta-opcion" onClick={onSalir}>
                <i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i> Cerrar sesión
            </button>
            <button className="cuenta-opcion" onClick={onBorrar}>
                <i className="fa-solid fa-trash-can" aria-hidden="true"></i> Borrar mi cuenta
            </button>
        </>
    );
}

// Celular: al pie del menú lateral, con todo a la vista
export function CuentaMovil({ usuario, onEntrar, onCambiarContrasena, onSalir, onBorrar }) {
    return (
        <div className="cuenta-movil">
            {usuario == null ? (
                <button className="btn-entrar" onClick={onEntrar}>Entrar</button>
            ) : (
                <>
                    <p className="cuenta-datos"><Inicial usuario={usuario} /><span className="cuenta-email">{usuario.email}</span></p>
                    <OpcionesCuenta usuario={usuario} onCambiarContrasena={onCambiarContrasena} onSalir={onSalir} onBorrar={onBorrar} />
                </>
            )}
        </div>
    );
}

// Escritorio: "Entrar", o el círculo con la inicial y su menú
export default function MenuCuenta({ usuario, onEntrar, onCambiarContrasena, onSalir, onBorrar }) {
    const [abierto, setAbierto] = useState(false);
    const contenedor = useRef(null);
    const boton = useRef(null);

    // Se cierra con Escape (el foco vuelve al círculo), tocando afuera o cuando el foco sale
    useEffect(() => {
        if (!abierto) return;
        function alPresionarTecla(e) {
            if (e.key !== "Escape") return;
            setAbierto(false);
            boton.current?.focus();
        }
        function alTocar(e) {
            if (!contenedor.current?.contains(e.target)) setAbierto(false);
        }
        document.addEventListener("keydown", alPresionarTecla);
        document.addEventListener("pointerdown", alTocar);
        return () => {
            document.removeEventListener("keydown", alPresionarTecla);
            document.removeEventListener("pointerdown", alTocar);
        };
    }, [abierto]);

    if (usuario == null) {
        return <div className="cuenta"><button className="btn-entrar" onClick={onEntrar}>Entrar</button></div>;
    }

    // El foco vuelve al círculo antes de abrir una ventana: al cerrarla, tiene a dónde volver
    function elegir(accion) {
        setAbierto(false);
        boton.current?.focus();
        accion();
    }

    function alSalirElFoco(e) {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false);
    }

    return (
        <div className="cuenta" ref={contenedor} onBlur={alSalirElFoco}>
            <button
                ref={boton}
                className="btn-cuenta"
                aria-label={`Tu cuenta: ${usuario.email}`}
                aria-expanded={abierto}
                aria-controls="menu-cuenta"
                onClick={() => setAbierto(!abierto)}
            >
                <Inicial usuario={usuario} />
            </button>
            {abierto && (
                <div id="menu-cuenta" className="cuenta-menu">
                    <p className="cuenta-datos">Tu cuenta<span className="cuenta-email">{usuario.email}</span></p>
                    <OpcionesCuenta
                        usuario={usuario}
                        onCambiarContrasena={() => elegir(onCambiarContrasena)}
                        onSalir={() => elegir(onSalir)}
                        onBorrar={() => elegir(onBorrar)}
                    />
                </div>
            )}
        </div>
    );
}
