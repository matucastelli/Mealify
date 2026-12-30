import { useEffect, useRef, useState } from "react";
import { DIAS, FRANJAS } from "../lib/constantes.js";
import { comprasDePortada, RECETAS_PORTADA } from "../lib/ejemplo.js";
import ImagenReceta from "./ImagenReceta.jsx";

const DIAS_PORTADA = DIAS.slice(0, 3);
const COMIDAS = FRANJAS.filter(({ valor }) => valor === "almuerzo" || valor === "cena");
const VACIO = Array(DIAS_PORTADA.length * COMIDAS.length).fill(null);
const COSAS_A_LA_VISTA = 4;

// Dónde caen las recetas al entrar: [hueco, receta]. En pantallas angostas el tercer día no se ve (ver style.css)
const CAEN = [[0, 2], [3, 0], [4, 1]];
const CAEN_ANGOSTA = [[0, 0], [3, 1]];
const PRIMERA_MS = 1600;
const ENTRE_UNA_Y_OTRA_MS = 650;

const con = (huecos, hueco, receta) => huecos.map((antes, i) => i === hueco ? receta : antes);
const comprasDe = (huecos) => comprasDePortada(huecos.filter(receta => receta != null).map(receta => RECETAS_PORTADA[receta]));

// El plan de ejemplo de la portada, que se puede tocar: "+" suma una comida, tocar una la quita y la lista de
// compras cambia al momento. Al entrar, las primeras caen solas; con "reducir movimiento" ya están puestas
export default function PlanPortada({ oculto }) {
    // En cada hueco (día por día), el lugar de su receta en RECETAS_PORTADA, o null
    const [{ huecos, antes }, setPlan] = useState({ huecos: VACIO, antes: VACIO });
    const contenedor = useRef(null);

    const cambiar = (hueco, receta) => setPlan(({ huecos }) => ({ huecos: con(huecos, hueco, receta), antes: huecos }));

    useEffect(() => {
        if (oculto) return;
        const caen = window.matchMedia("(min-width: 560px)").matches ? CAEN : CAEN_ANGOSTA;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const puesto = caen.reduce((huecos, [hueco, receta]) => con(huecos, hueco, receta), VACIO);
            setPlan({ huecos: puesto, antes: puesto });
            return;
        }
        setPlan({ huecos: VACIO, antes: VACIO });
        const relojes = caen.map(([hueco, receta], orden) => setTimeout(() => {
            // Si mientras tanto se tocó ese lugar o ya se sumó esa receta, queda lo que se eligió
            setPlan(actual => actual.huecos[hueco] != null || actual.huecos.includes(receta)
                ? actual
                : { huecos: con(actual.huecos, hueco, receta), antes: actual.huecos });
        }, PRIMERA_MS + orden * ENTRE_UNA_Y_OTRA_MS));
        return () => relojes.forEach(clearTimeout);
    }, [oculto]);

    // El botón que se tocó se cambia por otro en el mismo lugar: el foco pasa a ese
    function tocar(hueco) {
        const libre = RECETAS_PORTADA.findIndex((_, receta) => !huecos.includes(receta));
        cambiar(hueco, huecos[hueco] == null ? libre : null);
        requestAnimationFrame(() => contenedor.current?.querySelectorAll(".portada-hueco button")[hueco].focus({ preventScroll: true }));
    }

    const clavesAntes = new Set(comprasDe(antes).map(({ clave }) => clave));
    const compras = comprasDe(huecos);
    // Primero lo que se acaba de sumar
    const nuevas = compras.filter(({ clave }) => !clavesAntes.has(clave));
    const aLaVista = [...nuevas, ...compras.filter(({ clave }) => clavesAntes.has(clave))].slice(0, COSAS_A_LA_VISTA);

    return (
        <section ref={contenedor} className="portada-plan" aria-label="Plan de ejemplo">
            <div className="portada-barra">
                <strong><i className="fa-solid fa-calendar-week" aria-hidden="true"></i> Tu semana</strong>
                <span>Probalo: tocá +</span>
            </div>
            <div className="portada-semana">
                {DIAS_PORTADA.map((dia, d) => (
                    <div className="portada-dia" key={dia.valor}>
                        <h2>{dia.nombre}</h2>
                        {COMIDAS.map((comida, c) => {
                            const hueco = d * COMIDAS.length + c;
                            const receta = RECETAS_PORTADA[huecos[hueco]];
                            const donde = `${dia.nombre.toLowerCase()}, ${comida.nombre.toLowerCase()}`;
                            return (
                                <div className="portada-hueco" key={comida.valor}>
                                    <h3><i className={`fa-solid ${comida.icono}`} aria-hidden="true"></i> {comida.nombre}</h3>
                                    {receta ? (
                                        <button key="receta" type="button" className="portada-receta" aria-label={`Quitar ${receta.title} del ${donde}`} onClick={() => tocar(hueco)}>
                                            <ImagenReceta src={receta.image} />
                                            <span>{receta.title}</span>
                                        </button>
                                    ) : (
                                        <button key="vacio" type="button" className="portada-agregar" aria-label={`Agregar una comida al ${donde}`} onClick={() => tocar(hueco)}>
                                            <i className="fa-solid fa-plus" aria-hidden="true"></i>
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
            <div className="portada-lista">
                <div className="portada-lista-titulo">
                    <h2><i className="fa-solid fa-basket-shopping" aria-hidden="true"></i> Tu lista</h2>
                    <span>{compras.length === 0 ? "Vacía" : `${compras.length} cosas`}</span>
                </div>
                <ul>
                    {aLaVista.map(({ clave, nombre, comprar }) => (
                        <li key={clave} className={clavesAntes.has(clave) ? "" : "nuevo"}>
                            <span className="portada-casilla" aria-hidden="true"></span>
                            <span>{nombre.replace(/ \(.*\)/, "")}</span>
                            <strong>{comprar}</strong>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
