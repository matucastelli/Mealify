import { useEffect, useRef } from "react";
import { cuentasPrendidas } from "../lib/supabase.js";
import PlanPortada from "./PlanPortada.jsx";

const TITULO = "Todas tus comidas de la semana, en un solo plan";

// Cada bloque muestra algo de la app (decorativo) y lo dice con palabras
const BLOQUES = [
    {
        titulo: "Recetas a tu medida",
        texto: "Marcás tus alergias una vez y las sacamos de todas las búsquedas.",
        muestra: (
            <div className="muestra-filtros">
                <span className="elegido"><i className="fa-solid fa-check"></i> Sin maní</span>
                <span className="elegido"><i className="fa-solid fa-check"></i> Sin leche</span>
                <span>Vegetariana</span>
                <span>Hasta 30 min</span>
            </div>
        ),
    },
    {
        titulo: "Cuánto comés cada día",
        texto: "Las calorías y los macros se suman solos, contra tu objetivo.",
        muestra: (
            <div className="muestra-calorias">
                <p><strong>794</strong> / 1.520 kcal</p>
                <div><span></span></div>
            </div>
        ),
    },
    {
        titulo: "La cocina, paso a paso",
        texto: "La receta con las cantidades para los que son en casa.",
        muestra: (
            <div className="muestra-pasos">
                <p><span>1</span> Cortá el zucchini en cubos.</p>
                <p><span>2</span> Dorá el ajo en aceite.</p>
            </div>
        ),
    },
];

export default function Landing({ oculto, onEmpezar, onYaTengoCuenta }) {
    const contenedor = useRef(null);

    // Los bloques entran al bajar hasta ellos
    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                }
            });
        });
        contenedor.current.querySelectorAll(".portada-bloque").forEach(elemento => observer.observe(elemento));
        return () => observer.disconnect();
    }, []);

    return (
        <div id="landing" ref={contenedor} className={oculto ? "oculto" : ""}>
            <main>
                <section className="hero">
                    <div className="hero-interior">
                        <div className="hero-contenido">
                            <span className="marca-landing">Mealify</span>
                            {/* Una palabra por span para la entrada en cascada; los espacios quedan, así se lee igual */}
                            <h1 tabIndex={-1}>
                                {TITULO.split(" ").map((palabra, i) => (
                                    <span key={i}>
                                        {i > 0 && " "}
                                        <span className="palabra" style={{ "--i": i }}>{palabra}</span>
                                    </span>
                                ))}
                            </h1>
                            <p>Elegís qué comer cada día y te decimos qué comprar, en los paquetes que venden en el súper.</p>
                            <button id="btnEmpezar" className="btn-pill" onClick={onEmpezar}>
                                Empezar ahora <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
                            </button>
                            {cuentasPrendidas && <button className="btn-link btn-ya-cuenta" onClick={onYaTengoCuenta}>Ya tengo cuenta</button>}
                        </div>
                        <PlanPortada oculto={oculto} />
                    </div>
                </section>
                <section className="portada-bloques" aria-label="Qué más hace">
                    {BLOQUES.map(({ titulo, texto, muestra }) => (
                        <div className="portada-bloque" key={titulo}>
                            <div className="portada-muestra" aria-hidden="true">{muestra}</div>
                            <h2>{titulo}</h2>
                            <p>{texto}</p>
                        </div>
                    ))}
                </section>
            </main>
            <footer>
                <p>Mealify — Proyecto de portfolio</p>
                <div className="footer-links">
                    <a href="https://github.com/matucastelli" target="_blank" rel="noopener noreferrer">
                        <i className="fa-brands fa-github" aria-hidden="true"></i> GitHub
                    </a>
                    <a href="https://www.linkedin.com/in/matias-castelli-68a2342a2" target="_blank" rel="noopener noreferrer">
                        <i className="fa-brands fa-linkedin" aria-hidden="true"></i> LinkedIn
                    </a>
                    <a href="mailto:castellimatias5@gmail.com">
                        <i className="fa-solid fa-envelope" aria-hidden="true"></i> Contacto
                    </a>
                    <a href="/privacidad.html">
                        <i className="fa-solid fa-shield-halved" aria-hidden="true"></i> Privacidad
                    </a>
                    <a href="/terminos.html">
                        <i className="fa-solid fa-file-lines" aria-hidden="true"></i> Términos
                    </a>
                    {/* El plan gratis de Spoonacular exige este link: no sacarlo */}
                    <a href="https://spoonacular.com/food-api" target="_blank" rel="noopener noreferrer">
                        <i className="fa-solid fa-utensils" aria-hidden="true"></i> Recetas de spoonacular
                    </a>
                </div>
            </footer>
        </div>
    );
}
