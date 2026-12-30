import { useSyncExternalStore } from "react";

function escuchar(alCambiar) {
    window.addEventListener("online", alCambiar);
    window.addEventListener("offline", alCambiar);
    return () => {
        window.removeEventListener("online", alCambiar);
        window.removeEventListener("offline", alCambiar);
    };
}

// Si el dispositivo está conectado a una red. Puede estarlo y no tener internet
export function useConexion() {
    return useSyncExternalStore(escuchar, () => navigator.onLine);
}
