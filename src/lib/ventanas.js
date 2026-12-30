// Lo que está abierto y Atrás tiene que cerrar: las ventanas (los modales) y las porciones del plan en la compu. Cada
// una se anota al abrirse con la función que la cierra, así el botón Atrás hace lo mismo que su × o su "Listo"
const abiertas = [];
let avisar = () => {};
const GESTOS = ["touchmove", "wheel"];

// Con una ventana abierta, el dedo y la rueda del mouse solo desplazan lo que está adentro. Si se moviera la página de
// atrás, la barra de Safari cambiaría de tamaño y con ella el alto de la ventana
function frenarPagina(e) {
    // Con dos dedos, o con Ctrl y la rueda, se hace zoom; los controles deslizantes necesitan el gesto
    if (e.touches?.length > 1 || e.ctrlKey || !e.cancelable || e.target.closest("input[type=range]")) return;
    for (let elemento = e.target; elemento && elemento !== document.body; elemento = elemento.parentElement) {
        const seDesplaza = /auto|scroll/.test(getComputedStyle(elemento).overflowY);
        if (seDesplaza && elemento.scrollHeight > elemento.clientHeight) return;
    }
    e.preventDefault();
}

// `tapaLaPagina`: false si se abre en la página misma, que se tiene que poder seguir moviendo
export function registrarVentana(cerrar, { tapaLaPagina = true } = {}) {
    const ventana = { cerrar, tapaLaPagina };
    // passive: false es lo que permite frenar el gesto. Repetirlo no suma otro
    if (tapaLaPagina) for (const gesto of GESTOS) document.addEventListener(gesto, frenarPagina, { passive: false });
    abiertas.push(ventana);
    avisar();
    return () => {
        abiertas.splice(abiertas.indexOf(ventana), 1);
        if (!abiertas.some(abierta => abierta.tapaLaPagina)) GESTOS.forEach(gesto => document.removeEventListener(gesto, frenarPagina));
        avisar();
    };
}

export function hayVentanas() {
    return abiertas.length > 0;
}

// Puede no cerrarse: por ejemplo, mientras se está borrando la cuenta
export function cerrarUltimaVentana() {
    abiertas.at(-1)?.cerrar();
}

export function alCambiarVentanas(funcion) {
    avisar = funcion;
    return () => { avisar = () => {}; };
}
