import { useState } from "react";
import { ACTIVIDADES, SEXOS, RANGOS, esMenor, metaPara, metasPara } from "../lib/macros.js";

// Campos del perfil, compartidos por "Tus datos" (Mi progreso) y la bienvenida.
// Los valores van como texto mientras se escriben; validarPerfil los convierte al guardar.

const NUMEROS = {
    edad: { etiqueta: "Edad", modo: "numeric" },
    // Con decimales, para poder escribir "1,65"
    altura: { etiqueta: "Altura", modo: "decimal" },
    peso: { etiqueta: "Peso", modo: "decimal" },
};

export default function CampoPerfil({ campo, idFormulario, valores, errores, onCambiar }) {
    const id = `${idFormulario}-${campo}`;
    const comunes = { id, valor: valores[campo], error: errores[campo], onCambiar: valor => onCambiar(campo, valor) };
    if (campo === "sexo") return <OpcionesBotones {...comunes} etiqueta="Sexo" opciones={SEXOS} ayuda="La fórmula de las calorías usa uno de estos dos valores." />;
    if (campo === "actividad") return <OpcionesLista {...comunes} etiqueta="Actividad" opciones={ACTIVIDADES} />;
    if (campo === "meta") {
        return (
            <OpcionesBotones
                {...comunes}
                etiqueta="Meta"
                opciones={metasPara(valores.edad)}
                valor={metaPara(valores)}
                ayuda={esMenor(valores.edad) && "Si querés bajar de peso, consultalo antes con un profesional de la nutrición."}
            />
        );
    }
    const { etiqueta, modo } = NUMEROS[campo];
    return (
        <CampoNumero {...comunes} etiqueta={etiqueta} unidad={RANGOS[campo].unidad} modo={modo} />
    );
}

// Grupo de opciones con su etiqueta, la ayuda y el error abajo
function Grupo({ id, etiqueta, error, ayuda, children }) {
    const descripciones = [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(" ");
    return (
        <fieldset className="campo-perfil" data-con-error={error ? "" : undefined} aria-describedby={descripciones || undefined}>
            <legend>{etiqueta}</legend>
            {children}
            {ayuda && <p id={`${id}-ayuda`} className="campo-ayuda">{ayuda}</p>}
            {error && <p id={`${id}-error`} className="mensaje-error">{error}</p>}
        </fieldset>
    );
}

// Un renglón por opción, con su descripción a la vista
function OpcionesLista({ id, etiqueta, opciones, valor, error, onCambiar }) {
    return (
        <Grupo id={id} etiqueta={etiqueta} error={error}>
            <div className="opciones-lista">
                {opciones.map(opcion => (
                    <label key={opcion.valor} className={opcion.valor === valor ? "elegida" : ""}>
                        <input type="radio" name={id} value={opcion.valor} checked={opcion.valor === valor} onChange={() => onCambiar(opcion.valor)} />
                        <span>
                            <strong>{opcion.nombre}</strong>
                            <span className="opcion-detalle">{opcion.descripcion}</span>
                        </span>
                    </label>
                ))}
            </div>
        </Grupo>
    );
}

// Grupo de botones que se comporta como radios (flechas del teclado incluidas). La opción
// elegida muestra ✓; solo late la que se acaba de tocar, no las que ya venían elegidas
function OpcionesBotones({ id, etiqueta, opciones, valor, error, ayuda, onCambiar }) {
    const [recienElegida, setRecienElegida] = useState(null);
    return (
        <Grupo id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
            <div className="opciones-botones">
                {opciones.map(opcion => (
                    <label
                        key={opcion.valor}
                        className={[opcion.valor === valor && "elegida", opcion.valor === recienElegida && "latido"].filter(Boolean).join(" ")}
                    >
                        <input
                            type="radio"
                            name={id}
                            value={opcion.valor}
                            checked={opcion.valor === valor}
                            onChange={() => { setRecienElegida(opcion.valor); onCambiar(opcion.valor); }}
                        />
                        {opcion.nombre}
                        {opcion.valor === valor && <i className="fa-solid fa-check" aria-hidden="true"></i>}
                    </label>
                ))}
            </div>
        </Grupo>
    );
}

// Texto con teclado numérico, así se puede escribir el decimal con coma
export function CampoNumero({ id, etiqueta, unidad, modo, valor, error, onCambiar }) {
    return (
        <div className="campo-perfil">
            <label htmlFor={id}>{etiqueta}</label>
            <div className="campo-con-unidad">
                <input
                    id={id}
                    type="text"
                    inputMode={modo}
                    value={valor}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onChange={e => onCambiar(e.target.value)}
                />
                <span>{unidad}</span>
            </div>
            {error && <p id={`${id}-error`} className="mensaje-error">{error}</p>}
        </div>
    );
}
