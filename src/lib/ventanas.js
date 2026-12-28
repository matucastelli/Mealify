// Ventanas abiertas (los modales y el menú del celular). Cada una se anota al abrirse con la
// función que la cierra, así el botón Atrás hace lo mismo que su ×
const abiertas = [];
let avisar = () => {};
const GESTOS = ["touchmove", "wheel"];

// Con una ventana abierta, el dedo y la rueda del mouse solo desplazan lo que está adentro. Si se moviera la página de
// atrás, la barra de Safari cambiaría de tamaño y con ella el alto del menú
function frenarPagina(e) {
    // Con dos dedos, o con Ctrl y la rueda, se hace zoom; los controles deslizantes necesitan el gesto
    if (e.touches?.length > 1 || e.ctrlKey || !e.cancelable || e.target.closest("input[type=range]")) return;
    for (let elemento = e.target; elemento && elemento !== document.body; elemento = elemento.parentElement) {
        const seDesplaza = /auto|scroll/.test(getComputedStyle(elemento).overflowY);
        if (seDesplaza && elemento.scrollHeight > elemento.clientHeight) return;
    }
    e.preventDefault();
}

export function registrarVentana(cerrar) {
    // passive: false es lo que permite frenar el gesto. Repetirlo no suma otro
    for (const gesto of GESTOS) document.addEventListener(gesto, frenarPagina, { passive: false });
    abiertas.push(cerrar);
    avisar();
    return () => {
        abiertas.splice(abiertas.indexOf(cerrar), 1);
        if (!hayVentanas()) GESTOS.forEach(gesto => document.removeEventListener(gesto, frenarPagina));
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
