import { registrarError } from "./_lib/registrarError.js";
import { crearClienteAdmin } from "./_lib/supabase.js";

// Borra la cuenta de quien tiene la sesión iniciada, con todos sus datos (las tablas borran en
// cascada). El id sale siempre de la sesión comprobada por Supabase, nunca de lo que mande el pedido
export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "DELETE") {
        res.setHeader("Allow", "DELETE");
        return res.status(405).json({ error: "Método no permitido" });
    }

    const [, token] = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "") ?? [];
    if (token == null) return res.status(401).json({ error: "Falta iniciar sesión" });

    try {
        const { auth } = crearClienteAdmin();
        const { data, error } = await auth.getUser(token);
        // 4xx: la sesión no vale. Cualquier otra cosa es que no se pudo comprobar
        if (error?.status >= 400 && error.status < 500 && error.status !== 429) {
            return res.status(401).json({ error: "La sesión no es válida" });
        }
        if (error) throw error;

        const { error: errorAlBorrar } = await auth.admin.deleteUser(data.user.id);
        if (errorAlBorrar) throw errorAlBorrar;
        res.status(200).json({ ok: true });
    } catch (error) {
        await registrarError("Al borrar una cuenta", error);
        res.status(500).json({ error: "No se pudo borrar la cuenta" });
    }
}
