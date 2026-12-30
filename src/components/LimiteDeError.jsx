import { Component } from "react";
import { avisarError } from "../lib/avisarError.js";

// Si algo falla al dibujar, React saca toda la página. En su lugar se explica y se puede recargar.
// Es una clase porque React no tiene un hook para esto
export default class LimiteDeError extends Component {
    state = { fallo: false };

    static getDerivedStateFromError() {
        return { fallo: true };
    }

    componentDidCatch(error) {
        avisarError(error);
    }

    render() {
        if (!this.state.fallo) return this.props.children;
        return (
            <main className="estado-vacio" role="alert">
                <i className="fa-solid fa-triangle-exclamation icono-lista-vacia" aria-hidden="true"></i>
                <p>Algo falló y no pudimos mostrar la página. Lo que ya habías guardado sigue acá.</p>
                <button className="btn-filtro" onClick={() => window.location.reload()}>Recargar</button>
                <p className="limite-contacto">¿Sigue pasando? Escribinos a <a href="mailto:mealifyapp16@gmail.com">mealifyapp16@gmail.com</a>.</p>
            </main>
        );
    }
}
