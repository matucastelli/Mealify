// "a, b y c"
export function enumerar(partes) {
    return partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}
