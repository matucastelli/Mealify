import { useState } from "react";
import { MAXIMO_BUSQUEDA } from "../lib/ruta.js";
import { getBusquedasRecientes, olvidarBusquedas, recordarBusqueda } from "../lib/storage.js";

// El campo de Buscar. Al entrar muestra debajo las últimas búsquedas, hasta que se escribe, se busca o se sale.
// `campo` es la referencia al campo y `termino`, lo que se buscó
export default function Buscador({ campo, texto, termino, onCambiarTexto, onBuscar }) {
    const [recientes, setRecientes] = useState([]);
    const cerrar = () => setRecientes([]);

    // Se leen cada vez: pueden haber cambiado en otra pestaña o al cerrar sesión
    function mostrarRecientes() {
        const sinBuscar = texto.trim().toLowerCase() !== termino.toLowerCase();
        setRecientes(sinBuscar ? [] : getBusquedasRecientes().filter(busqueda => busqueda.toLowerCase() !== termino.toLowerCase()));
    }

    function buscar(e) {
        e.preventDefault();
        cerrar();
        recordarBusqueda(texto);
        onBuscar(texto);
    }

    // Lo que se tocó desaparece. Con el teclado, el foco vuelve al campo; con el dedo sigue ahí, y se saca para que
    // se vaya el teclado del celular y se vean las recetas
    function repetir(e, busqueda) {
        campo.current.focus();
        if (e.detail > 0) campo.current.blur();
        cerrar();
        recordarBusqueda(busqueda);
        onBuscar(busqueda);
    }

    function borrar() {
        olvidarBusquedas();
        campo.current.focus();
        cerrar();
    }

    // Si no se buscó ese texto, lo que se ve sigue siendo lo mismo
    function limpiar() {
        if (termino === "") onCambiarTexto("");
        else onBuscar("");
        campo.current.focus();
        cerrar();
    }

    return (
        <div
            className="buscador-wrapper"
            onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) cerrar(); }}
            onKeyDown={e => {
                if (e.key !== "Escape" || recientes.length === 0) return;
                // Solo cierra la lista: en el campo, Escape además borraría lo escrito
                e.preventDefault();
                campo.current.focus();
                cerrar();
            }}
        >
            <form role="search" onSubmit={buscar}>
                <label htmlFor="buscador" className="sr-only">Buscar receta</label>
                <i className="fa-solid fa-magnifying-glass icono-buscar" aria-hidden="true"></i>
                <input
                    ref={campo}
                    type="search"
                    id="buscador"
                    placeholder="Buscar receta..."
                    enterKeyHint="search"
                    maxLength={MAXIMO_BUSQUEDA}
                    autoComplete="off"
                    value={texto}
                    onFocus={mostrarRecientes}
                    onClick={mostrarRecientes}
                    onChange={e => { cerrar(); onCambiarTexto(e.target.value); }}
                />
                {(texto !== "" || termino !== "") && (
                    <button type="button" className="btn-limpiar-busqueda" aria-label="Limpiar la búsqueda" onClick={limpiar}>
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                )}
            </form>
            {recientes.length > 0 && (
                // Al tocar la lista el foco sigue en el campo: si se fuera, se cerraría antes de elegir
                <div className="busquedas-recientes" role="group" aria-labelledby="titulo-recientes" onMouseDown={e => e.preventDefault()}>
                    <div>
                        <p id="titulo-recientes">Tus últimas búsquedas</p>
                        <button type="button" className="btn-link" aria-label="Borrar tus últimas búsquedas" onClick={borrar}>Borrar</button>
                    </div>
                    <ul>
                        {recientes.map(busqueda => (
                            <li key={busqueda}>
                                <button type="button" onClick={e => repetir(e, busqueda)}>
                                    <i className="fa-regular fa-clock" aria-hidden="true"></i> <span>{busqueda}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
