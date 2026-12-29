import { describirGuardado } from "../lib/migracion.js";

const TEXTOS = {
    favoritos: {
        icono: "fa-star",
        titulo: "Guardá tus favoritos",
        texto: "Entrá para guardar las recetas que te gustan y tenerlas en todos tus dispositivos.",
    },
    planificador: {
        icono: "fa-calendar-week",
        titulo: "Armá tu semana",
        texto: "Entrá para planificar tus comidas y tenerlas en todos tus dispositivos.",
    },
    compras: {
        icono: "fa-basket-shopping",
        titulo: "Tu lista de compras, armada sola",
        texto: "Entrá, armá tu plan y te decimos qué comprar.",
    },
    progreso: {
        icono: "fa-weight-hanging",
        titulo: "Seguí tu progreso",
        texto: "Entrá para guardar tus alergias, calcular tu objetivo de cada día y registrar tu peso.",
    },
};

// Lo que se ve sin cuenta en las secciones que la necesitan. `datos` es lo que quedó en el
// dispositivo de antes de las cuentas: { favoritos, planes, pesos, perfil, alergias }
export default function InvitacionCuenta({ seccion, datos, onEntrar }) {
    const { icono, titulo, texto } = TEXTOS[seccion];
    const guardado = describirGuardado(datos);

    return (
        <section className="seccion invitacion" aria-labelledby="titulo-invitacion">
            <i className={`fa-solid ${icono} invitacion-icono`} aria-hidden="true"></i>
            <h2 id="titulo-invitacion" tabIndex={-1}>{titulo}</h2>
            <p>{texto}</p>
            {guardado && <p>{guardado}</p>}
            <button className="btn-principal" onClick={onEntrar}>Entrar o crear cuenta</button>
        </section>
    );
}
