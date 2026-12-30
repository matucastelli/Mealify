// Franja debajo del encabezado mientras no hay internet o la cuenta no responde: se va sola cuando vuelve. La región existe siempre, así
// los lectores de pantalla la anuncian al aparecer
export default function SinConexion({ visible, titulo, children }) {
    return (
        <div role="status">
            {visible && (
                <p className="sin-conexion">
                    <i className="fa-solid fa-wifi-tachado" aria-hidden="true"></i>
                    <span><strong>{titulo}</strong> {children}</span>
                </p>
            )}
        </div>
    );
}
