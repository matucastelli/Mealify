import { anotarError } from "./_lib/anotarError.js";

// Recibe los errores que tuvo la app en el navegador (src/lib/avisarError.js). No hace falta una cuenta, así que
// lo puede llamar cualquiera: solo se acepta desde la app, y la base corta en 100 distintos por día
export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ error: "Método no permitido" });
    }
    if (req.headers.origin !== `https://${req.headers.host}`) {
        return res.status(403).json({ error: "No autorizado" });
    }

    let datos;
    try {
        // Leerlo lanza un error si no es JSON
        datos = req.body;
    } catch {
        datos = null;
    }
    const { lugar, mensaje } = datos ?? {};
    if (typeof mensaje !== "string" || mensaje.trim() === "") return res.status(400).json({ error: "Falta el mensaje" });

    await anotarError({
        origen: "app",
        lugar: /^[a-z]{1,20}$/.test(lugar) ? lugar : "otro",
        mensaje: mensaje.slice(0, 2000),
    });
    res.status(200).json({ ok: true });
}
