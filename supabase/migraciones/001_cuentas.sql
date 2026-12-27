-- Etapa 3.1: tablas de la cuenta, permisos y funciones.
-- Se corre una sola vez, entero, en el SQL Editor de Supabase. Va en una transacción:
-- si algo falla, no queda nada a medias.
begin;

-- ---------- Tablas ----------
-- Todas cuelgan de auth.users: borrar la cuenta borra sus datos.

-- El peso no está acá: es el registro más reciente de `pesos`. Los campos del perfil pueden
-- estar vacíos (quien solo cambió `personas` o tocó "Ahora no" también tiene su fila)
create table public.perfiles (
    usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    sexo text check (sexo in ('hombre', 'mujer')),
    edad smallint check (edad between 15 and 100),
    altura smallint check (altura between 120 and 230),
    actividad text check (actividad in ('sedentaria', 'ligera', 'moderada', 'intensa', 'muy-intensa')),
    meta text check (meta in ('bajar', 'mantener', 'subir')),
    -- { proteinaPorKg, grasasPct }; null es el reparto recomendado
    reparto jsonb check (
        reparto is null
        or coalesce(
            (reparto ->> 'proteinaPorKg')::numeric between 0.8 and 3
            and (reparto ->> 'grasasPct')::numeric between 15 and 45
            and length(reparto::text) <= 200,
            false
        )
    ),
    personas smallint not null default 1 check (personas between 1 and 12),
    perfil_omitido boolean not null default false
);

-- `receta` es lo que usan las tarjetas: { id, title, image, imageType, dishTypes }.
-- receta_id es el id de Spoonacular o, desde la etapa 4, "propia:<uuid>"
create table public.favoritos (
    usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    receta_id text not null check (receta_id ~ '^([0-9]{1,12}|propia:[0-9a-f-]{36})$'),
    receta jsonb not null check (
        coalesce(receta ->> 'id' = receta_id, false) and length(receta::text) <= 4000
    ),
    creado timestamptz not null default now(),
    primary key (usuario_id, receta_id)
);

-- `orden` admite decimales: mover una receta cambia una sola fila
create table public.plan (
    usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    dia text not null check (dia in ('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo')),
    franja text not null check (franja in ('desayuno', 'almuerzo', 'cena')),
    receta_id text not null check (receta_id ~ '^([0-9]{1,12}|propia:[0-9a-f-]{36})$'),
    orden double precision not null default 0 check (orden between -1e15 and 1e15),
    primary key (usuario_id, dia, franja, receta_id)
);

create table public.compras (
    usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    clave text not null check (length(clave) between 1 and 200),
    estado text not null check (estado in ('marcada', 'oculta')),
    primary key (usuario_id, clave)
);

create table public.pesos (
    usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    fecha date not null,
    kg numeric(4, 1) not null check (kg between 30 and 300),
    primary key (usuario_id, fecha)
);

-- ---------- Cada usuario ve solo lo suyo ----------

alter table public.perfiles enable row level security;
alter table public.favoritos enable row level security;
alter table public.plan enable row level security;
alter table public.compras enable row level security;
alter table public.pesos enable row level security;

-- `for all` cubre leer, crear, cambiar y borrar. `using` limita las filas que se tocan y
-- `with check`, las que se escriben (no se puede crear ni pasar una fila a nombre de otro)
create policy "solo lo propio" on public.perfiles for all to authenticated
    using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);
create policy "solo lo propio" on public.favoritos for all to authenticated
    using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);
create policy "solo lo propio" on public.plan for all to authenticated
    using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);
create policy "solo lo propio" on public.compras for all to authenticated
    using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);
create policy "solo lo propio" on public.pesos for all to authenticated
    using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);

-- Permisos explícitos: los de fábrica cambian según cuándo se creó el proyecto.
-- Sin cuenta (anon) no se accede a nada; la clave secreta (service_role) solo lee
revoke all on public.perfiles, public.favoritos, public.plan, public.compras, public.pesos
    from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.perfiles, public.favoritos, public.plan, public.compras, public.pesos
    to authenticated;
grant select on public.perfiles, public.favoritos, public.plan, public.compras, public.pesos
    to service_role;

-- ---------- Funciones ----------
-- `security invoker`: corren con los permisos de quien las llama, así que RLS también vale adentro.
-- Cada una es todo o nada.

-- Sube lo que había en el navegador a una cuenta vacía. `datos`:
-- { perfil: { sexo, edad, altura, actividad, meta, reparto } | null, personas, perfil_omitido,
--   favoritos: [receta], plan: [{ dia, franja, receta_id, orden }],
--   compras: [{ clave, estado }], pesos: [{ fecha, kg }] }
create function public.importar_datos(datos jsonb)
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

    insert into public.plan (usuario_id, dia, franja, receta_id, orden)
    select yo, p.dia, p.franja, p.receta_id, p.orden
    from jsonb_to_recordset(coalesce(datos -> 'plan', '[]'::jsonb))
        as p (dia text, franja text, receta_id text, orden double precision)
    on conflict do nothing;

    insert into public.compras (usuario_id, clave, estado)
    select yo, c.clave, c.estado
    from jsonb_to_recordset(coalesce(datos -> 'compras', '[]'::jsonb)) as c (clave text, estado text)
    on conflict do nothing;

    insert into public.pesos (usuario_id, fecha, kg)
    select yo, w.fecha, w.kg
    from jsonb_to_recordset(coalesce(datos -> 'pesos', '[]'::jsonb)) as w (fecha date, kg numeric)
    on conflict do nothing;
end;
$$;

-- Cambia el plan y sus compras juntos. Los dos tienen que ser listas: si falta uno se corta
-- antes de borrar nada
create function public.reemplazar_plan(nuevo_plan jsonb, nuevas_compras jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    yo uuid := auth.uid();
begin
    if jsonb_typeof(nuevo_plan) is distinct from 'array'
        or jsonb_typeof(nuevas_compras) is distinct from 'array'
    then
        raise exception 'datos_invalidos';
    end if;

    delete from public.plan p where p.usuario_id = yo;
    delete from public.compras c where c.usuario_id = yo;

    insert into public.plan (usuario_id, dia, franja, receta_id, orden)
    select yo, p.dia, p.franja, p.receta_id, p.orden
    from jsonb_to_recordset(nuevo_plan)
        as p (dia text, franja text, receta_id text, orden double precision)
    on conflict do nothing;

    insert into public.compras (usuario_id, clave, estado)
    select yo, c.clave, c.estado
    from jsonb_to_recordset(nuevas_compras) as c (clave text, estado text)
    on conflict do nothing;
end;
$$;

revoke execute on function public.importar_datos(jsonb) from public, anon, authenticated, service_role;
revoke execute on function public.reemplazar_plan(jsonb, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.importar_datos(jsonb) to authenticated;
grant execute on function public.reemplazar_plan(jsonb, jsonb) to authenticated;

commit;
