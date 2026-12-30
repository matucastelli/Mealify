// Prueba que cada ícono que usa la app esté en iconos.css, y que ahí no sobre ninguno.
// Uso: node scripts/probar-iconos.mjs
import { readdirSync, readFileSync } from "node:fs";

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const deSrc = readdirSync(new URL("../src/", import.meta.url), { recursive: true })
    .filter(archivo => /\.jsx?$/.test(archivo))
    .map(archivo => `src/${archivo.replaceAll("\\", "/")}`);
const codigo = [...deSrc, "index.html", "privacidad.html", "terminos.html"].map(leer).join("\n");
const css = leer("iconos.css");

const ESTILOS = ["fa-solid", "fa-regular", "fa-brands"];
const nombres = (texto) => new Set((texto.match(/\bfa-[a-z0-9-]+/g) ?? []).filter(nombre => !ESTILOS.includes(nombre)));
const usados = nombres(codigo);
const dibujados = nombres([...css.matchAll(/^(\.fa-[^{]+)\{ --ancho/gm)].map(regla => regla[1]).join("\n"));

const faltan = [...usados].filter(nombre => !dibujados.has(nombre));
const sobran = [...dibujados].filter(nombre => !usados.has(nombre));
if (faltan.length > 0) console.log(`FALLA faltan en iconos.css: ${faltan.join(", ")}`);
if (sobran.length > 0) console.log(`FALLA no se usan: ${sobran.join(", ")}`);
if (usados.size === 0 || faltan.length > 0 || sobran.length > 0) process.exitCode = 1;
else console.log(`ok    los ${usados.size} íconos que usa la app están en iconos.css, y no sobra ninguno`);
