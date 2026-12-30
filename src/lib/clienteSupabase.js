import { createClient } from "@supabase/supabase-js";
import { CLAVE_SESION } from "./supabase.js";

// Aparte de supabase.js para que la librería, que es grande, se baje solo cuando se usa.
// La clave publicable está hecha para el navegador: lo que protege los datos son los permisos
// por usuario de la base (supabase/migraciones). PKCE: al volver de Google, los datos de la
// sesión no viajan en la dirección de la página
export const crearCliente = () => createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_CLAVE_PUBLICABLE, {
    auth: { flowType: "pkce", storageKey: CLAVE_SESION },
});
