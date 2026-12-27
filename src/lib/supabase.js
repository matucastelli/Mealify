import { createClient } from "@supabase/supabase-js";

// Las cuentas se prenden con VITE_CUENTAS=si (hasta el lanzamiento, solo en local y en los
// previews). Apagadas, `supabase` es null y la app funciona como antes
export const cuentasPrendidas = import.meta.env.VITE_CUENTAS === "si";

// Dónde guarda la librería la sesión en localStorage
export const CLAVE_SESION = "sesionCuenta";

// La clave publicable está hecha para el navegador: lo que protege los datos son los permisos
// por usuario de la base (supabase/migraciones). PKCE: al volver de Google, los datos de la
// sesión no viajan en la dirección de la página
export const supabase = cuentasPrendidas
    ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_CLAVE_PUBLICABLE, {
        auth: { flowType: "pkce", storageKey: CLAVE_SESION },
    })
    : null;
