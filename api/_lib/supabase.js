import { createClient } from "@supabase/supabase-js";

// Cliente con la clave secreta, que saltea los permisos por usuario: solo para /api, nunca
// para el navegador (por eso la variable no lleva VITE_)
export function crearClienteAdmin() {
    return createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_CLAVE_SECRETA, {
        auth: { persistSession: false, autoRefreshToken: false },
    });
}
