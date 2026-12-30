-- Los errores de la app y del servidor, para el resumen por mail (repositorio privado mealify-copia).
-- No dice de quién fue cada uno. Se corre una sola vez, entero, en el SQL Editor de Supabase, después de
-- 006_agregados.sql. Va en una transacción: si algo falla, no queda nada a medias. No cambia nada de lo que ya hay.
begin;

-- Los que se repiten en un día van juntos, en una sola fila
create table public.errores (
    dia date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
    origen text not null check (origen in ('app', 'servidor')),
    lugar text not null check (char_length(lugar) between 1 and 60),
    mensaje text not null check (char_length(mensaje) between 1 and 400),
    veces integer not null default 1,
    ultima timestamptz not null default now(),
    primary key (dia, origen, lugar, mensaje)
);

-- Sin ninguna política, un usuario no puede leer ni escribir nada: solo el servidor, con la clave secreta
alter table public.errores enable row level security;
revoke all on public.errores from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.errores to service_role;

-- /api/error lo puede llamar cualquiera: con 100 errores distintos en el día no se suman más
create function public.anotar_error(origen_nuevo text, lugar_nuevo text, mensaje_nuevo text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
    update public.errores e set veces = e.veces + 1, ultima = now()
    where e.dia = hoy and e.origen = origen_nuevo and e.lugar = lugar_nuevo and e.mensaje = mensaje_nuevo;
    if found or (select count(*) from public.errores e where e.dia = hoy) >= 100 then
        return;
    end if;

    insert into public.errores as e (dia, origen, lugar, mensaje)
    values (hoy, origen_nuevo, lugar_nuevo, mensaje_nuevo)
    on conflict (dia, origen, lugar, mensaje) do update set veces = e.veces + 1, ultima = now();
end;
$$;

revoke execute on function public.anotar_error(text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.anotar_error(text, text, text) to service_role;

commit;

-- Tiene que dar 1
select count(*) as listo from pg_tables where schemaname = 'public' and tablename = 'errores';
