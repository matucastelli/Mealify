-- Segunda tanda: el plan y las compras guardan de qué semana son; el plan suma porciones,
-- merienda, colaciones y cosas simples (una banana).
-- Se corre una sola vez, entero, en el SQL Editor de Supabase, después de 001_cuentas.sql.
-- Va en una transacción: si algo falla, no queda nada a medias.
begin;

-- ---------- Plan ----------

-- `semana` es la fecha del lunes. Lo que ya había era de la semana en curso: el valor por defecto lo
-- completa y después se saca, para que la app la mande siempre
alter table public.plan
    add column semana date not null default (date_trunc('week', now() at time zone 'America/Argentina/Buenos_Aires')::date),
    add column porciones numeric(3, 1) not null default 1
        check (porciones = 0.5 or (porciones between 1 and 12 and porciones = trunc(porciones))),
    -- { nombre, calorias, proteinas, grasas, carbohidratos } de lo que no es una receta. No se exige
    -- acá que esté: al cambiar solo las porciones, la fila que se manda no lo trae y se rechazaría
    add column simple jsonb check (simple is null or length(simple::text) <= 500);

alter table public.plan
    alter column semana drop default,
    add constraint plan_semana_check
        check (extract(isodow from semana) = 1 and semana between '2020-01-01' and '2100-01-01'),
    drop constraint plan_pkey,
    add primary key (usuario_id, semana, dia, franja, receta_id),
    drop constraint plan_franja_check,
    add constraint plan_franja_check
        check (franja in ('desayuno', 'almuerzo', 'merienda', 'cena', 'colaciones')),
    drop constraint plan_receta_id_check,
    add constraint plan_receta_id_check
        check (receta_id ~ '^([0-9]{1,12}|propia:[0-9a-f-]{36}|simple:[a-z0-9-]{1,40})$');

-- ---------- Compras ----------

alter table public.compras
    add column semana date not null default (date_trunc('week', now() at time zone 'America/Argentina/Buenos_Aires')::date);

alter table public.compras
    alter column semana drop default,
    add constraint compras_semana_check
        check (extract(isodow from semana) = 1 and semana between '2020-01-01' and '2100-01-01'),
    drop constraint compras_pkey,
    add primary key (usuario_id, semana, clave);

-- ---------- Funciones ----------
-- Las mismas de la 001, con las columnas nuevas. Los permisos de la 001 siguen valiendo

-- plan: [{ semana, dia, franja, receta_id, orden, porciones, simple }]
-- compras: [{ semana, clave, estado }]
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
        or exists (select 1 from public.perfiles e where e.usuario_id = yo and e.sexo is not null)
    then
        raise exception 'cuenta_con_datos';
    end if;

    insert into public.perfiles as e
        (usuario_id, sexo, edad, altura, actividad, meta, reparto, personas, perfil_omitido)
    values (
        yo,
        perfil ->> 'sexo',
        (perfil ->> 'edad')::smallint,
        (perfil ->> 'altura')::smallint,
        perfil ->> 'actividad',
        perfil ->> 'meta',
        nullif(perfil -> 'reparto', 'null'::jsonb),
        coalesce((datos ->> 'personas')::smallint, 1),
        coalesce((datos ->> 'perfil_omitido')::boolean, false)
    )
    on conflict (usuario_id) do update set
        sexo = excluded.sexo,
        edad = excluded.edad,
        altura = excluded.altura,
        actividad = excluded.actividad,
        meta = excluded.meta,
        reparto = excluded.reparto,
        personas = excluded.personas,
        perfil_omitido = excluded.perfil_omitido;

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

-- Cambia las semanas que vienen en `nuevo_plan`, con sus compras. Las demás no se tocan
create or replace function public.reemplazar_plan(nuevo_plan jsonb, nuevas_compras jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    yo uuid := auth.uid();
    semanas date[];
begin
    if jsonb_typeof(nuevo_plan) is distinct from 'array'
        or jsonb_typeof(nuevas_compras) is distinct from 'array'
    then
        raise exception 'datos_invalidos';
    end if;

    select coalesce(array_agg(distinct p.semana), '{}') into semanas
    from jsonb_to_recordset(nuevo_plan) as p (semana date);

    delete from public.plan p where p.usuario_id = yo and p.semana = any (semanas);
    delete from public.compras c where c.usuario_id = yo and c.semana = any (semanas);

    insert into public.plan (usuario_id, semana, dia, franja, receta_id, orden, porciones, simple)
    select yo, p.semana, p.dia, p.franja, p.receta_id, p.orden, coalesce(p.porciones, 1), nullif(p.simple, 'null'::jsonb)
    from jsonb_to_recordset(nuevo_plan)
        as p (semana date, dia text, franja text, receta_id text, orden double precision, porciones numeric, simple jsonb)
    on conflict do nothing;

    insert into public.compras (usuario_id, semana, clave, estado)
    select yo, c.semana, c.clave, c.estado
    from jsonb_to_recordset(nuevas_compras) as c (semana date, clave text, estado text)
    where c.semana = any (semanas)
    on conflict do nothing;
end;
$$;

-- La API vuelve a leer las columnas
notify pgrst, 'reload schema';

commit;
