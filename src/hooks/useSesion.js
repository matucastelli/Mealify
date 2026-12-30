import { useEffect, useState } from "react";
import { local } from "../lib/almacen.js";
import { CLAVE_SESION, supabase } from "../lib/supabase.js";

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
    const [sesion, setSesion] = useState({ estado: supabase == null ? "sinCuenta" : "cargando", usuario: null });

    useEffect(() => {
        if (supabase == null) return;
        // Avisa al arrancar (también al volver de Google), al entrar, al salir y al renovarse
        const { data } = supabase.auth.onAuthStateChange((_evento, nuevaSesion) => {
            // Sin internet, una sesión vencida no se puede renovar y llega vacía aunque siga
            // guardada: se espera a que vuelva la conexión
            if (nuevaSesion == null && local.leer(CLAVE_SESION) != null) return;
            const usuario = resumirUsuario(nuevaSesion?.user);
            setSesion({ estado: usuario == null ? "sinCuenta" : "conCuenta", usuario });
        });
        return () => data.subscription.unsubscribe();
    }, []);

    return sesion;
}
