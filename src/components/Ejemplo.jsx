import { useState } from "react";
import { comprasDelEjemplo, crearPlanEjemplo, recetasEjemplo } from "../lib/ejemplo.js";
import { describirGuardado } from "../lib/migracion.js";
import { contarCompras } from "../lib/listaCompras.js";
import ListaCompras from "./ListaCompras.jsx";
import Planificador from "./Planificador.jsx";

const TEXTOS = {
    planificador: "Recorrelo. Con una cuenta gratis armás el tuyo.",
    compras: "Sale sola del plan. Con una cuenta gratis armás la tuya.",
};

const PLAN = crearPlanEjemplo();
const PLANES = {};
const NINGUNA = new Set();

// Lo que se ve sin cuenta en Plan y en Compras: los de verdad, con un plan ya armado. Se cambia de día, se abren
// las recetas y se tilda la lista, sin guardar nada; para cambiar el plan pide la cuenta (`onCrearCuenta`).
// `datos` es lo que quedó en el dispositivo de antes de las cuentas: se avisa que no se perdió
export default function Ejemplo({ seccion, semana, diaVisible, onCambiarDia, datos, onVerReceta, onIrAlPlan, onIrACompras, onCompartir, onCrearCuenta, onEntrar }) {
    const [compras, setCompras] = useState({ marcadas: [], ocultas: [], faltan: [] });
    const [personas, setPersonas] = useState(1);
    const [vista, setVista] = useState("dia");
    const ingredientes = comprasDelEjemplo(PLAN, personas);
    const { marcadas, ocultas, faltan } = compras;
    const guardado = describirGuardado(datos);

    // El foco queda en la ventana de la cuenta
    const pedirCuenta = () => {
        onCrearCuenta();
        return false;
    };

    const alternar = ({ clave }) => setCompras({
        ...compras,
        marcadas: marcadas.includes(clave) ? marcadas.filter(otra => otra !== clave) : [...marcadas, clave],
    });

    return (
        <>
            {TEXTOS[seccion] && (
                <div className={`cartel-ejemplo ${seccion === "compras" ? "en-compras" : ""}`} role="note">
                    <p><strong>Esto es un ejemplo</strong></p>
                    <p>{TEXTOS[seccion]}</p>
                    {guardado && <p>{guardado}</p>}
                    <div>
                        <button type="button" className="btn-principal" onClick={onCrearCuenta}>Crear mi cuenta</button>
                        <button type="button" className="btn-link" onClick={onEntrar}>Ya tengo cuenta</button>
                    </div>
                </div>
            )}
            <Planificador
                ejemplo
                oculto={seccion !== "planificador"}
                semana={semana}
                actual={semana}
                planes={PLANES}
                plan={PLAN}
                recetas={recetasEjemplo}
                fallidas={NINGUNA}
                personas={1}
                objetivo={null}
                diaVisible={diaVisible}
                onCambiarDia={onCambiarDia}
                vista={vista}
                onCambiarVista={setVista}
                onVerDia={(dia) => { onCambiarDia(dia); setVista("dia"); }}
                compras={contarCompras(ingredientes, compras)}
                onIrACompras={onIrACompras}
                onVerReceta={onVerReceta}
                onIrAProgreso={pedirCuenta}
                onEliminar={pedirCuenta}
                onCambiarPorciones={pedirCuenta}
                onSoltar={pedirCuenta}
                onAbrirMover={pedirCuenta}
                onAbrirRepetir={pedirCuenta}
                onAbrirAgregar={pedirCuenta}
            />
            <ListaCompras
                ejemplo
                oculto={seccion !== "compras"}
                semana={semana}
                actual={semana}
                ingredientes={ingredientes}
                fallidas={0}
                noDisponibles={0}
                marcadas={marcadas}
                ocultas={ocultas}
                faltan={faltan}
                faltaMas={[]}
                personas={personas}
                onCambiarPersonas={setPersonas}
                onMeFalta={({ clave }) => setCompras({ ...compras, faltan: [...faltan, clave] })}
                onToggleCompra={alternar}
                onLimpiar={() => setCompras({ ...compras, marcadas: [], ocultas: [...ocultas, ...marcadas] })}
                onRestaurar={() => setCompras({ ...compras, marcadas: [...marcadas, ...ocultas], ocultas: [] })}
                onAgregar={pedirCuenta}
                onCompartir={onCompartir}
                onIrAlPlan={onIrAlPlan}
            />
        </>
    );
}
