import { useEsMovil } from "../hooks/useEsMovil.js";
import { useSeEsconde } from "../hooks/useSeEsconde.js";
import { SECCIONES } from "../lib/ruta.js";
import MenuCuenta from "./MenuCuenta.jsx";

// Las secciones van arriba en escritorio y en una barra fija abajo en el celular. Ahí el encabezado se esconde al bajar.
// `cuenta` es null con las cuentas apagadas; si no, { estado, usuario, onEntrar, onCambiarContrasena, onSalir, onBorrar }
export default function Header({ seccionActiva, onCambiarSeccion, onClickMarca, cuenta }) {
    const esMovil = useEsMovil();
    const escondido = useSeEsconde(esMovil);
    // Mientras se lee la sesión no se muestra nada: "Entrar" aparecería un instante de más
    const mostrarCuenta = cuenta != null && cuenta.estado !== "cargando";

    const secciones = (
        <nav id="nav-principal" aria-label="Secciones">
            {SECCIONES.map(({ seccion, nombre, corto, icono }) => {
                const activo = seccion === seccionActiva;
                return (
                    <button
                        key={seccion}
                        className={`tab ${activo ? "activo" : ""}`}
                        aria-current={activo ? "page" : undefined}
                        onClick={() => onCambiarSeccion(seccion)}
                    >
                        {esMovil && <i className={`fa-solid ${icono}`} aria-hidden="true"></i>}
                        {esMovil ? corto : nombre}
                    </button>
                );
            })}
        </nav>
    );

    return (
        <>
            <header id="header-principal" className={escondido ? "escondido" : ""}>
                <h1 className="marca">
                    <button className="btn-marca" aria-label="Mealify: volver al inicio" onClick={onClickMarca}>
                        <img src="/logo.svg" alt="" id="logo" />
                        <span>Mealify</span>
                    </button>
                </h1>
                {!esMovil && secciones}
                {mostrarCuenta && (
                    <MenuCuenta
                        usuario={cuenta.usuario}
                        onEntrar={cuenta.onEntrar}
                        onCambiarContrasena={cuenta.onCambiarContrasena}
                        onSalir={cuenta.onSalir}
                        onBorrar={cuenta.onBorrar}
                    />
                )}
            </header>
            {esMovil && secciones}
        </>
    );
}
