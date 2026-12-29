-- Alergias que no están en la lista: se escriben ("otra:kiwi") y van en la misma columna.
-- Se corre una sola vez, entero, en el SQL Editor de Supabase, después de 003_alergias.sql.
-- Va en una transacción: si algo falla, no queda nada a medias. La versión anterior de la app sigue
-- andando después de correrlo.
begin;

-- Los valores y los largos son los de src/lib/alergias.js. Si una es null, array_to_string pone "?" y no pasa
alter table public.perfiles
    drop constraint perfiles_alergias_check,
    add constraint perfiles_alergias_check check (
        array_to_string(alergias, ',', '?') ~ '^((gluten|lacteos|huevo|mani|frutos-secos|mariscos|pescado|soja|sesamo|otra:[^,[:cntrl:]]{1,40})(,|$))*$'
        and '' <> all (alergias)
        and cardinality(alergias) <= 29
    );

commit;

-- Tiene que devolver 1
select count(*) from pg_constraint
where conrelid = 'public.perfiles'::regclass and conname = 'perfiles_alergias_check'
    and pg_get_constraintdef(oid) like '%otra:%';
