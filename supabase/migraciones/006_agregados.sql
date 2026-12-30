-- Lo que se suma a mano a la lista de compras (papel, pan) y porciones de medio en medio en el plan.
-- Se corre una sola vez, entero, en el SQL Editor de Supabase, después de 005_faltan.sql.
-- Va en una transacción: si algo falla, no queda nada a medias. La versión anterior de la app sigue
-- andando después de correrlo; la nueva lo necesita.
begin;

-- ---------- Porciones ----------

alter table public.plan
    drop constraint plan_porciones_check,
    add constraint plan_porciones_check check (porciones between 0.5 and 12 and porciones * 2 = trunc(porciones * 2));

-- ---------- Lo agregado a mano ----------

-- Cuelga de auth.users: borrar la cuenta borra sus datos
create table public.agregados (
    usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    semana date not null check (extract(isodow from semana) = 1 and semana between '2020-01-01' and '2100-01-01'),
    nombre text not null check (char_length(nombre) between 1 and 60 and nombre = btrim(nombre)),
    estado text not null default 'pendiente' check (estado in ('pendiente', 'marcada', 'oculta')),
    orden double precision not null default 0 check (orden between -1e15 and 1e15),
    primary key (usuario_id, semana, nombre)
);

-- Lo mismo que las demás tablas (ver 001): cada usuario ve y cambia solo lo suyo, sin cuenta no se accede
-- a nada y la clave secreta solo lee
alter table public.agregados enable row level security;
create policy "solo lo propio" on public.agregados for all to authenticated
    using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);
revoke all on public.agregados from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.agregados to authenticated;
grant select on public.agregados to service_role;

-- ---------- Subir lo que había en el navegador ----------

-- La misma de la 003, con lo agregado a mano. Los permisos de la 001 siguen valiendo
-- agregados: [{ semana, nombre, estado, orden }]
create or replace function public.importar_datos(datos jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    yo uuid := auth.uid();
    perfil jsonb := coalesce(nullif(datos -> 'perfil', 'null'::jsonb), '{}'::jsonb);
begin
    -- Por si otro dispositivo cargó datos mientras tanto: nunca se pisa una cuenta con datos
    if exists (select 1 from public.favoritos f where f.usuario_id = yo)
        or exists (select 1 from public.plan p where p.usuario_id = yo)
        or exists (select 1 from public.compras c where c.usuario_id = yo)
        or exists (select 1 from public.agregados a where a.usuario_id = yo)
        or exists (select 1 from public.pesos w where w.usuario_id = yo)
        or exists (select 1 from public.perfiles e where e.usuario_id = yo and (e.sexo is not null or e.alergias <> '{}'))
    then
        raise exception 'cuenta_con_datos';
    end if;

    insert into public.perfiles as e
        (usuario_id, sexo, edad, altura, actividad, meta, reparto, personas, perfil_omitido, alergias)
    values (
        yo,
        perfil ->> 'sexo',
        (perfil ->> 'edad')::smallint,
        (perfil ->> 'altura')::smallint,
        perfil ->> 'actividad',
        perfil ->> 'meta',
        nullif(perfil -> 'reparto', 'null'::jsonb),
        coalesce((datos ->> 'personas')::smallint, 1),
        coalesce((datos ->> 'perfil_omitido')::boolean, false),
        array(select jsonb_array_elements_text(coalesce(nullif(datos -> 'alergias', 'null'::jsonb), '[]'::jsonb)))
    )
    on conflict (usuario_id) do update set
        sexo = excluded.sexo,
        edad = excluded.edad,
        altura = excluded.altura,
        actividad = excluded.actividad,
        meta = excluded.meta,
        reparto = excluded.reparto,
        personas = excluded.personas,
        perfil_omitido = excluded.perfil_omitido,
        alergias = excluded.alergias;

    -- Un milisegundo entre uno y otro, así `creado` conserva el orden en que estaban
    insert into public.favoritos (usuario_id, receta_id, receta, creado)
    select yo, f.receta ->> 'id', f.receta, now() + f.posicion * interval '1 millisecond'
    from jsonb_array_elements(coalesce(datos -> 'favoritos', '[]'::jsonb)) with ordinality as f (receta, posicion)
    on conflict do nothing;

    insert into public.plan (usuario_id, semana, dia, franja, receta_id, orden, porciones, simple)
    select yo, p.semana, p.dia, p.franja, p.receta_id, p.orden, coalesce(p.porciones, 1), nullif(p.simple, 'null'::jsonb)
    from jsonb_to_recordset(coalesce(datos -> 'plan', '[]'::jsonb))
        as p (semana date, dia text, franja text, receta_id text, orden double precision, porciones numeric, simple jsonb)
    on conflict do nothing;

    insert into public.compras (usuario_id, semana, clave, estado)
    select yo, c.semana, c.clave, c.estado
    from jsonb_to_recordset(coalesce(datos -> 'compras', '[]'::jsonb)) as c (semana date, clave text, estado text)
    on conflict do nothing;

    insert into public.agregados (usuario_id, semana, nombre, estado, orden)
    select yo, a.semana, a.nombre, a.estado, a.orden
    from jsonb_to_recordset(coalesce(datos -> 'agregados', '[]'::jsonb)) as a (semana date, nombre text, estado text, orden double precision)
    on conflict do nothing;

    insert into public.pesos (usuario_id, fecha, kg)
    select yo, w.fecha, w.kg
    from jsonb_to_recordset(coalesce(datos -> 'pesos', '[]'::jsonb)) as w (fecha date, kg numeric)
    on conflict do nothing;
end;
$$;

-- La API vuelve a leer las tablas
notify pgrst, 'reload schema';

commit;

-- Tiene que devolver 2
select (select count(*) from pg_policies where schemaname = 'public' and tablename = 'agregados')
    + (select count(*) from pg_constraint
        where conrelid = 'public.plan'::regclass and conname = 'plan_porciones_check'
            and pg_get_constraintdef(oid) like '%trunc%*%');
