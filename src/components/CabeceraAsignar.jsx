import ImagenReceta from "./ImagenReceta.jsx";

// Arriba de las ventanas de agregar, mover y repetir: qué se hace y con qué receta ({ title, image, icono? })
export default function CabeceraAsignar({ etiqueta, receta }) {
    return (
        <div className="asignar-receta">
            <ImagenReceta tamano="chica" src={receta.image} icono={receta.icono} />
            <h3 id="titulo-modal-asignar">
                <span className="asignar-etiqueta">{etiqueta}</span> <span className="asignar-titulo">{receta.title}</span>
            </h3>
        </div>
    );
}
