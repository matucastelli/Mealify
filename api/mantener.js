import { crearClienteAdmin } from "./_lib/supabase.js";

// Supabase pausa los proyectos gratis con poca actividad en 7 días. Las tareas diarias de
// Vercel (vercel.json) llaman acá para que haya consultas a la base aunque nadie use la app
export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    // Vercel manda CRON_SECRET en cada llamada. Sin la variable cargada no se deja pasar a nadie
    const secreto = process.env.CRON_SECRET;
    if (!secreto || req.headers.authorization !== `Bearer ${secreto}`) {
        return res.status(401).json({ error: "No autorizado" });
    }

    try {
        const { error } = await crearClienteAdmin().from("perfiles").select("usuario_id").limit(1);
        if (error) throw error;
        res.status(200).json({ ok: true });
    } catch (error) {
        console.error("No se pudo consultar Supabase:", error);
        res.status(500).json({ error: "No se pudo consultar la base" });
    }
}
