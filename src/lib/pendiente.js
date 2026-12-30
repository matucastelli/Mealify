// Lo que se quiso hacer sin cuenta ({ tipo: "plan" | "favorito", receta }), para retomarlo al
// entrar. Va en sessionStorage: sobrevive a la ida a Google y no pasa a otras pestañas
import { deSesion } from "./almacen.js";

const CLAVE = "pendiente";
const TIPOS = ["plan", "favorito"];

export function guardarPendiente({ tipo, receta }) {
    const { id, title, image, imageType, dishTypes, macros } = receta;
    deSesion.escribir(CLAVE, JSON.stringify({ tipo, receta: { id, title, image, imageType, dishTypes, macros } }), { callado: true });
}

export function descartarPendiente() {
    deSesion.borrar(CLAVE);
}

// La devuelve y la borra. null si no hay o si lo guardado no sirve
export function tomarPendiente() {
    const guardada = deSesion.leer(CLAVE);
    descartarPendiente();
    try {
        const pendiente = JSON.parse(guardada);
        return TIPOS.includes(pendiente?.tipo) && pendiente.receta?.id != null ? pendiente : null;
    } catch {
        return null;
    }
}
