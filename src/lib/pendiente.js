// Lo que se quiso hacer sin cuenta ({ tipo: "plan" | "favorito", receta }), para retomarlo al
// entrar. Va en sessionStorage: sobrevive a la ida a Google y no pasa a otras pestañas
const CLAVE = "pendiente";
const TIPOS = ["plan", "favorito"];

export function guardarPendiente({ tipo, receta }) {
    const { id, title, image, imageType, dishTypes, macros } = receta;
    sessionStorage.setItem(CLAVE, JSON.stringify({ tipo, receta: { id, title, image, imageType, dishTypes, macros } }));
}

export function descartarPendiente() {
    sessionStorage.removeItem(CLAVE);
}

// La devuelve y la borra. null si no hay o si lo guardado no sirve
export function tomarPendiente() {
    const guardada = sessionStorage.getItem(CLAVE);
    descartarPendiente();
    try {
        const pendiente = JSON.parse(guardada);
        return TIPOS.includes(pendiente?.tipo) && pendiente.receta?.id != null ? pendiente : null;
    } catch {
        return null;
    }
}
