import { useEffect, useState } from "react";
import { local } from "../lib/almacen.js";
import { terminarIngresoGoogle } from "../lib/cuenta.js";
import { vuelta } from "../lib/google.js";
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
        // Al volver de Google, no se sabe si hay sesión hasta que se termina de armar
        let armando = vuelta != null;
        let vigente = true;
        escucharSesion(nuevaSesion => {
            if (nuevaSesion == null && armando) return;
            // Sin internet, una sesión vencida no se puede renovar y llega vacía aunque siga
            // guardada: se espera a que vuelva la conexión
            if (nuevaSesion == null && haySesionGuardada()) return;
            const usuario = resumirUsuario(nuevaSesion?.user);
            setSesion({ estado: usuario == null ? "sinCuenta" : "conCuenta", usuario });
        });

        // Si no se puede bajar, se espera a que vuelva la conexión
        const abrir = () => obtenerSupabase().catch(() => {});
        const abrirSiHay = () => { if (haySesionGuardada()) abrir(); };
        // Sin una sesión no hace falta la librería para saberlo
        const empezar = () => {
            if (haySesionGuardada()) abrir();
            else setSesion({ estado: "sinCuenta", usuario: null });
        };
        if (armando) {
            terminarIngresoGoogle().catch(() => {}).then(() => {
                armando = false;
                if (vigente) empezar();
            });
        } else empezar();

        // También si se entró en otra pestaña
        window.addEventListener("online", abrirSiHay);
        window.addEventListener("storage", abrirSiHay);
        document.addEventListener("visibilitychange", abrirSiHay);
        return () => {
            vigente = false;
            escucharSesion(null);
            window.removeEventListener("online", abrirSiHay);
            window.removeEventListener("storage", abrirSiHay);
            document.removeEventListener("visibilitychange", abrirSiHay);
        };
    }, []);

    return sesion;
}
