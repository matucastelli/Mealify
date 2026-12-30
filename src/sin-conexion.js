// Service worker: guarda la app en el dispositivo para que abra sin internet. vite.config.js lo publica como /sw.js
// y completa la versión y los archivos.
// Guarda solo la app. No toca los pedidos a /api ni las fotos de las recetas (los términos de Spoonacular no dejan
// guardarlos así), ni los de la cuenta.
const VERSION = "__VERSION__";
const ARCHIVOS = __ARCHIVOS__;
const PREFIJO = "mealify-";
const LETRAS = "letras";
// Con internet muy lento se abre la que está guardada
const ESPERA_PAGINA_MS = 4000;

self.addEventListener("install", evento => {
    // Lo de assets/ cambia de nombre con cada cambio; lo demás se pide de nuevo, por si el navegador tiene uno viejo
    const pedidos = ARCHIVOS.map(archivo => new Request(archivo, { cache: archivo.startsWith("/assets/") ? "default" : "reload" }));
    evento.waitUntil(caches.open(PREFIJO + VERSION).then(cache => cache.addAll(pedidos)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", evento => {
    evento.waitUntil((async () => {
        // También queda la versión anterior: puede seguir abierta en otra pestaña y pedir una parte
        const deLaApp = (await caches.keys()).filter(nombre => nombre.startsWith(PREFIJO) && nombre !== PREFIJO + VERSION);
        await Promise.all(deLaApp.slice(0, -1).map(nombre => caches.delete(nombre)));
        await self.clients.claim();
    })());
});

const guardada = async (ruta) => (await caches.open(PREFIJO + VERSION)).match(ruta, { ignoreVary: true });

// Primero la de internet: así una versión nueva se ve al recargar
async function abrirPagina(pedido, ruta) {
    const copia = await guardada(ruta);
    if (copia == null) return fetch(pedido);
    let temporizador;
    const demora = new Promise(resolver => { temporizador = setTimeout(() => resolver(copia), ESPERA_PAGINA_MS); });
    try {
        const respuesta = await Promise.race([fetch(pedido), demora]);
        return respuesta.status >= 500 ? copia : respuesta;
    } catch {
        return copia;
    } finally {
        clearTimeout(temporizador);
    }
}

// Si no es de esta versión, puede ser de la anterior
async function pedirArchivo(pedido, ruta) {
    return await guardada(ruta) ?? await caches.match(ruta, { ignoreVary: true }) ?? fetch(pedido);
}

// Las letras de Google no cambian: una vez bajadas quedan. La hoja que las nombra se renueva para la próxima vez
async function pedirLetras(evento, renovar) {
    const cache = await caches.open(LETRAS);
    const copia = await cache.match(evento.request.url);
    const bajar = async () => {
        // Con cors se puede ver si llegó bien
        const respuesta = await fetch(evento.request.url, { mode: "cors", credentials: "omit" });
        if (respuesta.ok) await cache.put(evento.request.url, respuesta.clone());
        return respuesta;
    };
    if (copia == null) return bajar();
    if (renovar) evento.waitUntil(bajar().catch(() => {}));
    return copia;
}

self.addEventListener("fetch", evento => {
    const { request: pedido } = evento;
    if (pedido.method !== "GET") return;
    const { origin, hostname, pathname } = new URL(pedido.url);
    if (hostname === "fonts.googleapis.com" || hostname === "fonts.gstatic.com") {
        evento.respondWith(pedirLetras(evento, hostname === "fonts.googleapis.com"));
    } else if (origin !== self.location.origin || pathname.startsWith("/api/")) {
        return;
    } else if (pedido.mode === "navigate") {
        const ruta = pathname === "/" ? "/index.html" : pathname;
        if (ARCHIVOS.includes(ruta)) evento.respondWith(abrirPagina(pedido, ruta));
    } else if (ARCHIVOS.includes(pathname) || pathname.startsWith("/assets/")) {
        evento.respondWith(pedirArchivo(pedido, pathname));
    }
});
