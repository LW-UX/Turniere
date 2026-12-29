-- Eine Nullaufnahme kann nach einem Umstellwurf mit einem Überwurf enden.
do $$
declare
  definition text := pg_get_functiondef(
    'dart_predictions.replay_darts(integer,integer,integer,jsonb)'::regprocedure
  );
  old_branch constant text := $old$        if bust then
          select max(dart_predictions.sum_dart_chances(remaining, total, n, false, points))$old$;
  new_branch constant text := $new$        if total = 0 then
          select coalesce(4 - min(n), 0) into chances from generate_series(1, 3) n
          where dart_predictions.sum_dart_chances(remaining, remaining, n, true, points) >= 0;
        elsif bust then
          select max(dart_predictions.sum_dart_chances(remaining, total, n, false, points))$new$;
begin
  if length(definition) - length(replace(definition, old_branch, '')) <> length(old_branch) then
    raise exception 'Erwarteter Prüfzweig für Doppelversuche ist nicht eindeutig vorhanden.';
  end if;

  execute replace(definition, old_branch, new_branch);
end;
$$;
