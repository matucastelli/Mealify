export const conMayuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

// "a, b y c", o "a, b ni c"
export function enumerar(partes, union = "y") {
    return partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} ${union} ${partes.at(-1)}`;
}
