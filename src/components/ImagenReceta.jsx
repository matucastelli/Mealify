import { useState } from "react";

// Los tamaños que tiene Spoonacular de cada foto, más grandes de lo que se ven por las pantallas de celular:
// "chica" para las miniaturas y "mediana" para las tarjetas
const MEDIDAS = { chica: "240x150", mediana: "312x231", grande: "480x360" };
// Lo que mide en la tarjeta: a lo ancho desde la tablet y, en el celular, cuadrada (recortada a los costados; ver .receta-foto)
const ANCHO_EN_TARJETA = "(min-width: 768px) 312px, 150px";

const enTamano = (src, tamano) => src?.replace(/(img\.spoonacular\.com\/recipes\/\d+)-\d+x\d+\./, `$1-${MEDIDAS[tamano]}.`);

// Foto de una receta. Si no tiene o no carga, muestra un recuadro con un ícono de cubiertos
// (o el `icono` que se pida) del mismo tamaño (las reglas de style.css que apuntan a la imagen también apuntan a .imagen-reemplazo).
// Con `tamano` se pide de esa medida y recién cuando está por verse; sin él, la original y enseguida
export default function ImagenReceta({ src, alt = "", icono, tamano }) {
    // Se guarda qué fotos fallaron: si cambia la receta, se vuelve a intentar con la nueva
    const [fallidas, setFallidas] = useState([]);
    // Si no existe en esa medida, se prueba con la original
    const foto = [tamano && enTamano(src, tamano), src].find(opcion => opcion && !fallidas.includes(opcion));

    if (!foto) {
        return (
            <div className={`imagen-reemplazo ${icono ? "con-icono" : ""}`} role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
                <i className={`fa-solid ${icono ?? "fa-utensils"}`}></i>
            </div>
        );
    }
    // En las tarjetas, el navegador elige entre dos según la pantalla
    const opciones = tamano === "mediana" && foto !== src ? `${foto} 312w, ${enTamano(src, "grande")} 480w` : undefined;
    // `loading` va antes que `src`: si no, el navegador ya la empezó a bajar
    return <img loading={tamano ? "lazy" : undefined} sizes={opciones && ANCHO_EN_TARJETA} srcSet={opciones} src={foto} alt={alt} onError={() => setFallidas([...fallidas, foto])} />;
}
