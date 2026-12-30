-- Öffentliche Wurfstatistiken folgen derselben Freigabeverzögerung wie die Restpunkte.
do $$
declare
  definition text := pg_get_functiondef(
    'public.dart_live_save(text,text,integer,text[],uuid,integer,text,jsonb,integer)'::regprocedure
  );
  old_stand constant text := '  changed_at := clock_timestamp();';
  new_stand constant text := $new$  stand := stand || jsonb_build_object('statistics',
    jsonb_build_object('match', dart_predictions.dart_run_statistics(start_points, p_starter, p_visits)->'match'));
  changed_at := clock_timestamp();$new$;
begin
  if length(definition) - length(replace(definition, old_stand, '')) <> length(old_stand) then
    raise exception 'Die Freigabestelle für den Livestand ist nicht eindeutig vorhanden.';
  end if;

  execute replace(definition, old_stand, new_stand);
end;
$$;
