// Filtrar no alcanza para una alergia: los datos de las recetas pueden tener errores
export default function AvisoRevisar() {
    return (
        <p className="aviso-revisar">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i> Si tenés una alergia, revisá siempre los ingredientes: los datos pueden tener errores.
        </p>
    );
}
