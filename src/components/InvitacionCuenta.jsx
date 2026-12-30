import { describirGuardado } from "../lib/migracion.js";

const TEXTOS = {
    favoritos: {
        icono: "fa-star",
        titulo: "Guardá tus favoritos",
        texto: "Con una cuenta gratis guardás las recetas que te gustan y las tenés en todos tus dispositivos.",
    },
    progreso: {
        icono: "fa-weight-hanging",
        titulo: "Seguí tu progreso",
        texto: "Con una cuenta gratis guardás tus alergias, calculás tu objetivo de cada día y registrás tu peso.",
    },
};

// Lo que se ve sin cuenta en Favoritos y en Mi progreso (en el plan y en las compras, ver Ejemplo). `datos` es lo que quedó en el
// dispositivo de antes de las cuentas: { favoritos, planes, pesos, perfil, alergias }
export default function InvitacionCuenta({ seccion, datos, onCrearCuenta, onEntrar }) {
    const { icono, titulo, texto } = TEXTOS[seccion];
    const guardado = describirGuardado(datos);

    return (
        <section className="seccion invitacion" aria-labelledby="titulo-invitacion">
            <i className={`fa-solid ${icono} invitacion-icono`} aria-hidden="true"></i>
            <h2 id="titulo-invitacion" tabIndex={-1}>{titulo}</h2>
            <p>{texto}</p>
            {guardado && <p>{guardado}</p>}
            <div className="invitacion-botones">
                <button type="button" className="btn-principal" onClick={onCrearCuenta}>Crear mi cuenta</button>
                <button type="button" className="btn-link" onClick={onEntrar}>Ya tengo cuenta</button>
            </div>
        </section>
    );
}
