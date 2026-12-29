// Botón que se prende y se apaga, con ✓ cuando está elegido
export default function OpcionFiltro({ elegida, onClick, children }) {
    return (
        <button type="button" className={`btn-filtro ${elegida ? "elegido" : ""}`} aria-pressed={elegida} onClick={onClick}>
            {elegida && <i className="fa-solid fa-check" aria-hidden="true"></i>}{children}
        </button>
    );
}
