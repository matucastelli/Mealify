// Lee y escribe las filas de la cuenta en Supabase. Recibe el cliente, así también se puede
// probar desde node (scripts/probar-nube.mjs)
import { TABLAS, filasDesdeCuenta, limpiezaDeCompras } from "./datosCuenta.js";

const ESPERA_MAXIMA = 15000;
// Las claves de "sacar" viajan en la dirección del pedido, que tiene un largo máximo
const MAXIMO_POR_PEDIDO = 50;
// Supabase no devuelve más filas que estas por pedido, y no avisa si quedaron otras
const FILAS_POR_PARTE = 1000;

// Ver sincronizar.js: el cambio queda guardado y se manda después
export const errorSinConexion = (causa) => Object.assign(new Error("Sin conexión", { cause: causa }), { sinConexion: true });

// 0: el pedido no llegó o no hubo respuesta. Con 429 o 5xx la cuenta no rechazó el cambio: no pudo atenderlo ahora
export const esPasajero = (status) => status === 0 || status === 429 || status >= 500;

// Supabase devuelve los errores en lugar de lanzarlos
async function pedir(consulta) {
    // Sin internet se avisa en el momento: con la sesión vencida, la librería reintenta 20 segundos
    if (globalThis.navigator?.onLine === false) throw errorSinConexion();
    const { data, error, status } = await consulta.abortSignal(AbortSignal.timeout(ESPERA_MAXIMA));
    if (error && esPasajero(status)) throw errorSinConexion(error);
    if (error) throw Object.assign(new Error(error.message), { codigo: error.code });
    return data;
}

// Lista para el filtro `in`. La librería no escapa las comillas, y un ingrediente puede tenerlas
function armarLista(valores) {
    return `(${valores.map(valor => `"${String(valor).replace(/[\\"]/g, "\\$&")}"`).join(",")})`;
}

// La librería completa con vacío las columnas que a una fila le faltan y otra trae: mover una receta
// y agregar otra a la vez le borraría las porciones a la primera. Van juntas solo las que traen lo mismo
function agruparPorColumnas(filas) {
    const grupos = new Map();
    for (const fila of filas) {
        const columnas = Object.keys(fila).sort().join();
        grupos.set(columnas, [...(grupos.get(columnas) ?? []), fila]);
    }
    return [...grupos.values()];
}

export function crearNube(cliente) {
    async function traerTabla(usuarioId, tabla) {
        const { columnas, orden } = TABLAS[tabla];
        const filas = [];
        let parte;
        do {
            let consulta = cliente.from(tabla).select(columnas.join(",")).eq("usuario_id", usuarioId);
            for (const columna of orden) consulta = consulta.order(columna);
            // Sin reintentos: si no hay conexión, se sabe enseguida
            parte = await pedir(consulta.range(filas.length, filas.length + FILAS_POR_PARTE - 1).retry(false));
            filas.push(...parte);
        } while (parte.length === FILAS_POR_PARTE);
        return filas;
    }

    async function traer(usuarioId) {
        const tablas = Object.fromEntries(await Promise.all(Object.keys(TABLAS).map(async tabla => [tabla, await traerTabla(usuarioId, tabla)])));
        try {
            for (const cambio of limpiezaDeCompras(tablas)) await guardar(usuarioId, cambio);
        } catch {
            // No impide usar la cuenta: se vuelve a probar la próxima vez que se traiga
        }
        return filasDesdeCuenta(tablas);
    }

    // Borra juntas las filas que solo se diferencian en la última columna de la clave
    async function sacar(usuarioId, tabla, filas) {
        const fijas = TABLAS[tabla].clave.slice(0, -1);
        const ultima = TABLAS[tabla].clave.at(-1);
        const grupos = new Map();
        for (const fila of filas) {
            const grupo = JSON.stringify(fijas.map(columna => fila[columna]));
            grupos.set(grupo, [...(grupos.get(grupo) ?? []), fila]);
        }
        for (const grupo of grupos.values()) {
            const filtro = Object.fromEntries(fijas.map(columna => [columna, grupo[0][columna]]));
            for (let i = 0; i < grupo.length; i += MAXIMO_POR_PEDIDO) {
                const valores = grupo.slice(i, i + MAXIMO_POR_PEDIDO).map(fila => fila[ultima]);
                await pedir(cliente.from(tabla).delete().match({ usuario_id: usuarioId, ...filtro }).filter(ultima, "in", armarLista(valores)));
            }
        }
    }

    async function guardar(usuarioId, { tabla, accion, filas }) {
        if (accion === "sacar") return sacar(usuarioId, tabla, filas);
        // Los favoritos se ordenan por la hora que les pone la base: en un mismo pedido sería igual para
        // todos y volverían en cualquier orden. Casi siempre es uno solo
        const tandas = tabla === "favoritos" ? filas.map(fila => [fila]) : agruparPorColumnas(filas);
        for (const tanda of tandas) {
            await pedir(cliente.from(tabla).upsert(
                tanda.map(fila => ({ usuario_id: usuarioId, ...fila })),
                { onConflict: ["usuario_id", ...TABLAS[tabla].clave].join(",") },
            ));
        }
    }

    // Sube todo a una cuenta vacía, de una vez. Si ya tiene datos lanza "cuenta_con_datos"
    async function importar({ perfiles: [{ personas, perfil_omitido, alergias, ...perfil }], favoritos, plan, compras, agregados, pesos }) {
        await pedir(cliente.rpc("importar_datos", {
            datos: {
                perfil: perfil.sexo == null ? null : perfil,
                personas,
                perfil_omitido,
                alergias,
                favoritos: favoritos.map(fila => fila.receta),
                plan,
                compras,
                agregados,
                pesos,
            },
        }));
    }

    // Cambia solo las semanas que están en `plan`
    async function reemplazarPlan(plan, compras) {
        await pedir(cliente.rpc("reemplazar_plan", { nuevo_plan: plan, nuevas_compras: compras }));
    }

    return { traer, guardar, importar, reemplazarPlan };
}
