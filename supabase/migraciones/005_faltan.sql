-- Lo que se daba por hecho que había en casa (aceite, sal, especias) y falta: un estado más en las compras.
-- Se corre una sola vez, entero, en el SQL Editor de Supabase, después de 004_otras_alergias.sql.
-- Va en una transacción: si algo falla, no queda nada a medias. La versión anterior de la app sigue
-- andando después de correrlo.
begin;

alter table public.compras
    drop constraint compras_estado_check,
    add constraint compras_estado_check check (estado in ('marcada', 'oculta', 'falta'));

commit;

-- Tiene que devolver 1
select count(*) from pg_constraint
where conrelid = 'public.compras'::regclass and conname = 'compras_estado_check'
    and pg_get_constraintdef(oid) like '%falta%';
