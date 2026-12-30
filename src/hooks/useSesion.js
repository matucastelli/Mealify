import { useEffect, useState } from "react";
import { local } from "../lib/almacen.js";
import { PARAMETRO_VUELTA } from "../lib/cuenta.js";
import { CLAVE_SESION, cuentasPrendidas, escucharSesion, obtenerSupabase } from "../lib/supabase.js";

const haySesionGuardada = () => local.leer(CLAVE_SESION) != null;

// Lo que la app necesita del usuario de Supabase
function resumirUsuario(usuario) {
    if (usuario == null) return null;
    return {
        id: usuario.id,
        email: usuario.email,
        // Quien solo entra con Google no tiene contraseña que cambiar
        tieneContrasena: usuario.app_metadata?.providers?.includes("email") ?? false,
    };
}

// Devuelve { estado, usuario }. `estado` es "cargando" mientras se lee la sesión guardada,
// y después "conCuenta" o "sinCuenta"
export function useSesion() {
    const [sesion, setSesion] = useState({ estado: cuentasPrendidas ? "cargando" : "sinCuenta", usuario: null });

    useEffect(() => {
        if (!cuentasPrendidas) return;
        escucharSesion(nuevaSesion => {
            // Sin internet, una sesión vencida no se puede renovar y llega vacía aunque siga
            // guardada: se espera a que vuelva la conexión
            if (nuevaSesion == null && haySesionGuardada()) return;
            const usuario = resumirUsuario(nuevaSesion?.user);
            setSesion({ estado: usuario == null ? "sinCuenta" : "conCuenta", usuario });
        });

        // Si no se puede bajar, se espera a que vuelva la conexión
        const abrir = () => obtenerSupabase().catch(() => {});
        const vuelveDeGoogle = new URLSearchParams(window.location.search).has(PARAMETRO_VUELTA);
        const abrirSiHay = () => { if (vuelveDeGoogle || haySesionGuardada()) abrir(); };
        abrirSiHay();
        // Sin una sesión no hace falta la librería para saberlo
        if (!vuelveDeGoogle && !haySesionGuardada()) setSesion({ estado: "sinCuenta", usuario: null });

        // También si se entró en otra pestaña
        window.addEventListener("online", abrirSiHay);
        window.addEventListener("storage", abrirSiHay);
        document.addEventListener("visibilitychange", abrirSiHay);
        return () => {
            escucharSesion(null);
            window.removeEventListener("online", abrirSiHay);
            window.removeEventListener("storage", abrirSiHay);
            document.removeEventListener("visibilitychange", abrirSiHay);
        };
    }, []);

    return sesion;
}
