import axios from "axios";
import { withMock } from "./_lib/mock.js";
import { registrarError } from "./_lib/registrarError.js";
import { traducirRespuesta } from "./_lib/traducirRespuesta.js";
import { traducirReceta } from "./_lib/traducirReceta.js";
import { extraerMacros } from "./_lib/macros.js";

export default async function handler(req, res) {
    const { id } = req.query;

    try {
        const original = await withMock(`detalle_n_${id}`, async () => {
            const url = `https://api.spoonacular.com/recipes/${id}/information?includeNutrition=true&apiKey=${process.env.SPOONACULAR_KEY}`;
            const respuesta = await axios.get(url);
            const { nutrition, ...receta } = respuesta.data;
            return receta.id == null ? receta : { ...receta, macros: extraerMacros(nutrition) };
        });
        // Sin id es que Spoonacular no encontró la receta: no hay nada que traducir
        const datos = original.id == null
            ? original
            : await traducirRespuesta(res, `detalle_es_n_${id}`, original, traducirReceta);
        res.status(200).json(datos);
    } catch (error) {
        await registrarError("Al abrir una receta", error);
        res.status(500).json({ error: "Hubo un error al obtener el detalle" });
    }
}
