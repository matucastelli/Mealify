// Nutrientes de Spoonacular (por porción) que se devuelven como `macros`
const NUTRIENTES = {
    calorias: "Calories",
    proteinas: "Protein",
    grasas: "Fat",
    carbohidratos: "Carbohydrates",
};

// La nutrición completa de Spoonacular es pesada: solo se guardan los cuatro macros,
// redondeados, o null si falta alguno
export function extraerMacros(nutrition) {
    const nutrientes = nutrition?.nutrients ?? [];
    const macros = {};
    for (const [clave, nombre] of Object.entries(NUTRIENTES)) {
        const nutriente = nutrientes.find(n => n.name === nombre);
        if (typeof nutriente?.amount !== "number") return null;
        macros[clave] = Math.round(nutriente.amount);
    }
    return macros;
}
