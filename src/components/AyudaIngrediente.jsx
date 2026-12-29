// Con un grupo ("cítricos") Spoonacular a veces no saca nada, y no avisa
export default function AyudaIngrediente({ id }) {
    return <p id={id} className="filtros-ayuda">Escribí cada ingrediente (limón, naranja), no un grupo (cítricos).</p>;
}
