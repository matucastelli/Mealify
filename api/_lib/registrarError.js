import { anotarError } from "./anotarError.js";

// El error de axios trae el pedido completo, con la clave de Spoonacular en la dirección. Se
// registra solo lo que sirve para saber qué pasó: dónde, el código y el motivo que dio la API.
// Va a los registros de Vercel y al resumen por mail. Hay que esperarla: después de responder, Vercel frena la función
export async function registrarError(lugar, error) {
    const clave = process.env.SPOONACULAR_KEY;
    const tapar = (texto) => clave ? texto.replaceAll(clave, "<clave>") : texto;

    const respuesta = error?.response && `${error.response.status} ${error.response.data?.message ?? ""}`.trim();
    const detalle = error?.stack ?? error?.message ?? String(error);
    console.error(`${lugar}:`, tapar([respuesta, detalle].filter(Boolean).join("\n")));

    // Para el resumen alcanza el motivo o, si falló el código, el mensaje y la primera línea de dónde fue
    const [mensaje, donde] = [detalle.split("\n")[0], detalle.split("\n").find(linea => /^\s+at /.test(linea))];
    await anotarError({ origen: "servidor", lugar, mensaje: tapar(respuesta ?? [mensaje, donde?.trim().replace(/\(?(file:\/\/)?\/var\/task\//, "(")].filter(Boolean).join(" ")) });
}
