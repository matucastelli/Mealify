// Franja que avisa que hay recetas del plan sin cargar, en el Planificador y en la lista de
// compras. Sin `onReintentar` solo informa. La región live existe siempre, así se anuncia al aparecer
export default function AvisoFaltantes({ texto, reintentando, onReintentar }) {
    async function reintentar(e) {
        const titulo = e.currentTarget.closest("section").querySelector("h2");
        await onReintentar();
        // Si anduvo, la franja ya no está y el foco quedaría perdido: pasa al título de la sección
        setTimeout(() => {
            if (document.activeElement === document.body) titulo.focus();
        });
    }

    return (
        <div role="status">
            {texto && (
                <div className="aviso-faltantes">
                    <p><i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> {texto}</p>
                    {onReintentar && (
                        <button className="btn-reintentar" aria-busy={reintentando} onClick={reintentar}>
                            {reintentando ? "Cargando…" : "Reintentar"}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
