// Pasa HTML ajeno (las instrucciones de Spoonacular) a texto, sin insertarlo nunca en la página:
// DOMParser arma un documento aparte, donde los scripts no corren ni se cargan imágenes.
// Devuelve { parrafos, sonPasos }; `sonPasos` es true si todo el texto venía en una lista
export function textoDesdeHtml(html) {
    const documento = new DOMParser().parseFromString(html, "text/html");
    documento.querySelectorAll("script, style").forEach(elemento => elemento.remove());
    const cantidadItems = documento.querySelectorAll("li").length;
    documento.querySelectorAll("br").forEach(salto => salto.replaceWith("\n"));
    documento.querySelectorAll("li, p, div, h1, h2, h3, h4, h5, h6").forEach(bloque => bloque.append("\n"));

    const parrafos = documento.body.textContent.split("\n").map(texto => texto.trim()).filter(Boolean);
    return { parrafos, sonPasos: cantidadItems > 0 && parrafos.length === cantidadItems };
}
