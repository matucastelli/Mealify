// A dónde va el foco cuando lo que se tocó desaparece

export const idFranja = (dia, franja) => `franja-${dia}-${franja}`;

// El título de lo que se ve: la sección abierta o la portada. No desplaza la página
export function enfocarTitulo() {
    const titulo = document.querySelector("#app:not(.oculto) .seccion:not(.oculto) h2") ?? document.querySelector("#landing:not(.oculto) h1");
    titulo?.focus({ preventScroll: true });
}

// En el celular, el día que se ve. Espera a que se dibuje la tira
export function enfocarDiaDelPlan() {
    requestAnimationFrame(() => document.querySelector("#planificador:not(.oculto) .plan-tira-dia.elegido")?.focus());
}

// Una receta del plan o, si ahí ya no hay ninguna, "+ Agregar" de esa comida. Cada lugar es
// { dia, franja, indice }: se usa el primero que esté a la vista, porque en el celular se ve un solo día.
// Espera a que se dibuje el cambio
export function enfocarEnPlan(...lugares) {
    requestAnimationFrame(() => {
        for (const { dia, franja, indice } of lugares) {
            const comida = document.getElementById(idFranja(dia, franja));
            if (comida == null) continue;
            const tarjeta = comida.querySelectorAll(".receta-plan-card")[indice];
            (tarjeta?.querySelector("button") ?? comida.querySelector(".btn-agregar-franja")).focus();
            return;
        }
    });
}
