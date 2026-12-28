// Ventanas abiertas (los modales y el menú del celular). Cada una se anota al abrirse con la
// función que la cierra, así el botón Atrás hace lo mismo que su ×
const abiertas = [];
let avisar = () => {};

export function registrarVentana(cerrar) {
    abiertas.push(cerrar);
    avisar();
    return () => {
        abiertas.splice(abiertas.indexOf(cerrar), 1);
        avisar();
    };
}

export function hayVentanas() {
    return abiertas.length > 0;
}

// Puede no cerrarse: por ejemplo, mientras se está borrando la cuenta
export function cerrarUltimaVentana() {
    abiertas.at(-1)?.();
}

export function alCambiarVentanas(funcion) {
    avisar = funcion;
    return () => { avisar = () => {}; };
}
