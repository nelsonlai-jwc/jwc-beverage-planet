-- Add "nos" (count / pieces) as a raw material and recipe unit.
alter type public.measure_unit add value if not exists 'nos';

alter table public.cost_snapshot_lines drop constraint cost_snapshot_lines_unit_check;
alter table public.cost_snapshot_lines
  add constraint cost_snapshot_lines_unit_check check (unit in ('g', 'ml', 'nos', 'piece'));
