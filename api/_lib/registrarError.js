// El error de axios trae el pedido completo, con la clave de Spoonacular en la dirección. Se
// registra solo lo que sirve para saber qué pasó: dónde, el código y el motivo que dio la API
export function registrarError(texto, error) {
    const partes = [error?.stack ?? String(error)];
    if (error?.response) partes.unshift(`${error.response.status} ${error.response.data?.message ?? ""}`.trim());

    const clave = process.env.SPOONACULAR_KEY;
    const detalle = partes.join("\n");
    console.error(texto, clave ? detalle.replaceAll(clave, "<clave>") : detalle);
}
