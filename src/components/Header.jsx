import { useEffect, useRef, useState } from "react";
import MenuCuenta, { CuentaMovil } from "./MenuCuenta.jsx";

const TABS = [
    { seccion: "buscar", texto: "Buscar" },
    { seccion: "favoritos", texto: "Favoritos" },
    { seccion: "planificador", texto: "Planificador" },
    { seccion: "compras", texto: "Lista de compras" },
    { seccion: "progreso", texto: "Mi progreso" },
];

// Mismo corte que el CSS: por debajo de 768px el nav es un menú lateral
const CONSULTA_MOVIL = "(max-width: 767px)";

function useEsMovil() {
    const [esMovil, setEsMovil] = useState(() => window.matchMedia(CONSULTA_MOVIL).matches);
    useEffect(() => {
        const consulta = window.matchMedia(CONSULTA_MOVIL);
        const alCambiar = (e) => setEsMovil(e.matches);
        consulta.addEventListener("change", alCambiar);
        return () => consulta.removeEventListener("change", alCambiar);
    }, []);
    return esMovil;
}

// `cuenta` es null con las cuentas apagadas; si no, { estado, usuario, onEntrar, onCambiarContrasena, onSalir, onBorrar }
export default function Header({ seccionActiva, onCambiarSeccion, onClickMarca, cuenta }) {
    const [menuAbierto, setMenuAbierto] = useState(false);
    const esMovil = useEsMovil();
    const btnMenu = useRef(null);
    const btnCerrar = useRef(null);
    const claseMenu = menuAbierto ? "" : "oculto";

    function cerrarMenu() {
        setMenuAbierto(false);
    }

    // Menú abierto: el foco entra al menú y Escape lo cierra. Al cerrarse, el foco vuelve a la hamburguesa.
    useEffect(() => {
        if (!menuAbierto) return;
        btnCerrar.current?.focus();
        const alPresionarTecla = (e) => { if (e.key === "Escape") cerrarMenu(); };
        document.addEventListener("keydown", alPresionarTecla);
        return () => {
            document.removeEventListener("keydown", alPresionarTecla);
            btnMenu.current?.focus();
        };
    }, [menuAbierto]);

    function elegirSeccion(seccion) {
        cerrarMenu();
        onCambiarSeccion(seccion);
    }

    // En el celular, las acciones de la cuenta primero cierran el menú lateral
    function alCerrarMenu(accion) {
        return () => {
            cerrarMenu();
            accion();
        };
    }

    // Mientras se lee la sesión no se muestra nada: "Entrar" aparecería un instante de más
    const mostrarCuenta = cuenta != null && cuenta.estado !== "cargando";

    return (
        <header id="header-principal" className={cuenta ? "con-cuenta" : ""}>
            <h1 className="marca">
                <button className="btn-marca" aria-label="Mealify: volver al inicio" onClick={() => { cerrarMenu(); onClickMarca(); }}>
                    <img src="/logo.png" alt="" id="logo" />
                    <span>Mealify</span>
                </button>
            </h1>
            <button
                id="btnMenu"
                ref={btnMenu}
                aria-label="Abrir menú"
                aria-expanded={menuAbierto}
                aria-controls="nav-principal"
                onClick={() => setMenuAbierto(abierto => !abierto)}
            >
                <span className="barra"></span>
                <span className="barra"></span>
                <span className="barra"></span>
            </button>

            {/* En el celular, con el menú cerrado, inert saca los links del orden de foco */}
            <nav id="nav-principal" className={claseMenu} aria-label="Secciones" inert={esMovil && !menuAbierto}>
                <button id="btnCerrarTab" ref={btnCerrar} aria-label="Cerrar menú" onClick={cerrarMenu}>×</button>
                {TABS.map(tab => {
                    const activo = tab.seccion === seccionActiva;
                    return (
                        <button
                            key={tab.seccion}
                            className={`tab ${activo ? "activo" : ""}`}
                            aria-current={activo ? "page" : undefined}
                            onClick={() => elegirSeccion(tab.seccion)}
                        >
                            {tab.texto}
                        </button>
                    );
                })}
                {mostrarCuenta && esMovil && (
                    <CuentaMovil
                        usuario={cuenta.usuario}
                        onEntrar={alCerrarMenu(cuenta.onEntrar)}
                        onCambiarContrasena={alCerrarMenu(cuenta.onCambiarContrasena)}
                        onSalir={alCerrarMenu(cuenta.onSalir)}
                        onBorrar={alCerrarMenu(cuenta.onBorrar)}
                    />
                )}
            </nav>
            {mostrarCuenta && !esMovil && (
                <MenuCuenta
                    usuario={cuenta.usuario}
                    onEntrar={cuenta.onEntrar}
                    onCambiarContrasena={cuenta.onCambiarContrasena}
                    onSalir={cuenta.onSalir}
                    onBorrar={cuenta.onBorrar}
                />
            )}
            <div id="menu-backdrop" className={claseMenu} onClick={cerrarMenu}></div>
        </header>
    );
}
