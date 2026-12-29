-- Tercera tanda: las alergias propias, que se sacan de todas las búsquedas.
-- Se corre una sola vez, entero, en el SQL Editor de Supabase, después de 002_semanas.sql.
-- Va en una transacción: si algo falla, no queda nada a medias. La versión anterior de la app sigue
-- andando después de correrlo; la nueva lo necesita.
begin;

-- Los valores son los de src/lib/alergias.js. Los permisos de la tabla ya cubren la columna nueva
alter table public.perfiles
    add column alergias text[] not null default '{}'
        check (
            alergias <@ array['gluten', 'lacteos', 'huevo', 'mani', 'frutos-secos', 'mariscos', 'pescado', 'soja', 'sesamo']
            and cardinality(alergias) <= 9
        );

-- La misma de la 002, con las alergias. Los permisos de la 001 siguen valiendo
-- alergias: ["lacteos", "mani"]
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

    insert into public.pesos (usuario_id, fecha, kg)
    select yo, w.fecha, w.kg
    from jsonb_to_recordset(coalesce(datos -> 'pesos', '[]'::jsonb)) as w (fecha date, kg numeric)
    on conflict do nothing;
end;
$$;

-- La API vuelve a leer las columnas
notify pgrst, 'reload schema';

commit;

-- Tiene que devolver 1
select count(*) from information_schema.columns
where table_schema = 'public' and table_name = 'perfiles' and column_name = 'alergias';
