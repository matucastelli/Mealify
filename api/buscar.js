import axios from "axios";
import { withMock } from "./_lib/mock.js";
import { registrarError } from "./_lib/registrarError.js";
import { juntarFiltros, leerFiltros, separarDieta } from "./_lib/dietas.js";
import { traducirAIngles, traducirIngrediente } from "./_lib/traducir.js";
import { traducirRespuesta } from "./_lib/traducirRespuesta.js";
import { traducirTitulos } from "./_lib/traducirReceta.js";
import { extraerMacros } from "./_lib/macros.js";

const POR_PAGINA = 10;
// Spoonacular no deja saltear más
const DESDE_MAXIMO = 900;

// Con la información completa cada receta es muy pesada: queda lo que usan las tarjetas
function resumir({ id, title, image, imageType, dishTypes, readyInMinutes, preparationMinutes, cookingMinutes, nutrition }) {
    return { id, title, image, imageType, dishTypes, readyInMinutes, preparationMinutes, cookingMinutes, macros: extraerMacros(nutrition) };
}

// Cuántas recetas hay y las diez que siguen a `desde`. Además del texto acepta `sin` (alergias), `dieta`,
// `excluir` (ingredientes), `tiempo` y `comida`; las listas, separadas por comas. Con filtros, el texto puede faltar
export default async function handler(req, res) {
    const { query } = req.query;
    const desde = Math.min(Math.max(Math.trunc(Number(req.query.desde)) || 0, 0), DESDE_MAXIMO);
    const elegidos = leerFiltros(req.query);
    if (elegidos == null) return res.status(400).json({ error: "Hay un filtro que no conocemos" });

    try {
        // Spoonacular solo busca en inglés; el mock se guarda con el término ya traducido
        const { texto, filtros: delTexto } = separarDieta(String(query ?? ""));
        const [queryIngles, ...excluidos] = await Promise.all([
            texto === "" ? "" : traducirAIngles(texto),
            ...elegidos.excluir.map(traducirIngrediente),
        ]);
        const filtros = juntarFiltros([delTexto, ...elegidos.filtros, { excludeIngredients: excluidos.join() }]);
        const parametros = new URLSearchParams({
            ...(queryIngles && { query: queryIngles }),
            ...filtros,
            number: POR_PAGINA,
            offset: desde,
            addRecipeNutrition: true,
        });
        const { excludeIngredients, ...resto } = filtros;
        const termino = [queryIngles, ...Object.values(resto), excludeIngredients && `sin ${excludeIngredients}`].filter(Boolean).join(" con ").toLowerCase().replace(/[^a-z0-9]/g, "_") + (desde > 0 ? `_${desde}` : "");
        const original = await withMock(`buscar_n_${termino}`, async () => {
            const url = `https://api.spoonacular.com/recipes/complexSearch?${parametros}&apiKey=${process.env.SPOONACULAR_KEY}`;
            const respuesta = await axios.get(url);
            const { results = [], ...resto } = respuesta.data;
            return { ...resto, results: results.map(resumir) };
        });
        const datos = await traducirRespuesta(res, `buscar_es_n_${termino}`, original, async ({ results = [], ...resto }) => ({
            ...resto,
            results: await traducirTitulos(results),
        }));
        res.status(200).json(datos);
    } catch (error) {
        await registrarError("Al buscar recetas", error);
        res.status(500).json({ error: "Hubo un error al buscar recetas" });
    }
}
