-- Die Besetzung der Finalrunde folgt der WM27-Gruppenwertung mit drei Punkten pro Sieg.
do $$
declare
  definition text := pg_get_functiondef(
    'dart_predictions.resolve_dart_slot(text,text)'::regprocedure
  );
  old_points constant text := $old$sum(case when won > lost then case when lost = 0 then 3 else 2 end
               when won = 1 then 1 else 0 end) as points$old$;
  new_points constant text := 'sum(case when won > lost then 3 else 0 end) as points';
begin
  if length(definition) - length(replace(definition, old_points, '')) <> length(old_points) then
    raise exception 'Die bisherige Gruppenwertung ist nicht eindeutig vorhanden.';
  end if;

  execute replace(definition, old_points, new_points);
end;
$$;
