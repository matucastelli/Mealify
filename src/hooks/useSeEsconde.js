import { useEffect, useState } from "react";

// Lo que hay que moverse para que cuente: el dedo nunca está quieto del todo
const MINIMO = 8;
// Cerca del principio de la página siempre se ve
const DESDE = 80;

// Si el encabezado se esconde: sí al bajar, no al subir. Solo con `activo`
export function useSeEsconde(activo) {
    const [escondido, setEscondido] = useState(false);

    useEffect(() => {
        setEscondido(false);
        if (!activo) return;
        // El rebote del iPhone en los bordes no cuenta como subir ni bajar
        const lugar = () => Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
        let anterior = lugar();

        function alDesplazar() {
            const actual = lugar();
            if (actual < DESDE) setEscondido(false);
            else if (Math.abs(actual - anterior) < MINIMO) return;
            else setEscondido(actual > anterior);
            anterior = actual;
        }

        window.addEventListener("scroll", alDesplazar, { passive: true });
        return () => window.removeEventListener("scroll", alDesplazar);
    }, [activo]);

    return escondido;
}
