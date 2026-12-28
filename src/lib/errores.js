import { flushSync } from "react-dom";

// Lleva el foco al primer campo con error de `contenedor`, que lo lee con su mensaje. En los grupos
// de botones, al primer botón
export function enfocarError(contenedor) {
    contenedor.querySelector('[aria-invalid="true"], [data-con-error] input')?.focus();
}

// `mostrar` guarda los errores en el estado; se dibujan enseguida, así el campo ya está marcado
export function mostrarErrores(contenedor, mostrar) {
    flushSync(mostrar);
    enfocarError(contenedor);
}
