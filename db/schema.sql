-- Neon (Postgres) database of Puneet_CAD. Safe to run again: it only adds what is missing.
-- A project (the plant name in the app) has any number of ECRs. Each ECR can belong to a department.
create table if not exists projects(
 id uuid primary key default gen_random_uuid(),
 name text not null check (btrim(name)<>''),
 created_at timestamptz not null default now());
create unique index if not exists projects_name on projects(lower(name));

create table if not exists departments(
 id uuid primary key default gen_random_uuid(),
 name text not null check (btrim(name)<>''),
 created_at timestamptz not null default now());
create unique index if not exists departments_name on departments(lower(name));

create table if not exists ecrs(
 id uuid primary key,                         -- made by the app, so a new ECR keeps its number before the first save
 project_id uuid not null references projects(id),
 department_id uuid references departments(id),
 name text not null,
 position int not null default 0,             -- order of the ECR tabs
 building text,                               -- G+1 or G+3
 room_x int, room_y int,                      -- mm
 settings jsonb not null default '{}',        -- room, spacing, heights, AHU, support areas, colours
 more jsonb not null default '{}',            -- the user's own columns and other data without a table of its own
 version int not null default 1,              -- goes up with every save, so two people cannot overwrite each other unseen
 removed_at timestamptz,                      -- removed ECRs are kept and only hidden
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now());
create index if not exists ecrs_project on ecrs(project_id,position);
create index if not exists ecrs_department on ecrs(department_id);

-- One row for each item of an ECR. ECRs hold different equipment, so the fields all kinds share are columns
-- and the full record is in data. A new kind of equipment needs no change here.
create table if not exists equipment(
 id bigint generated always as identity primary key,
 ecr_id uuid not null references ecrs(id) on delete cascade,
 kind text not null,                          -- panels, transformers, openings, buses, wallExits, ...
 position int not null,
 tag text, type text, service text,
 width numeric, depth numeric, height numeric, -- mm
 floor int,
 data jsonb not null,
 unique(ecr_id,kind,position));
create index if not exists equipment_type on equipment(kind,type);

-- The rows of the cable pages: equipment master, feeders, cables, routes, trays, ...
create table if not exists cable_records(
 id bigint generated always as identity primary key,
 ecr_id uuid not null references ecrs(id) on delete cascade,
 table_name text not null,
 position int not null,
 data jsonb not null,
 unique(ecr_id,table_name,position));

create or replace function to_num(v text) returns numeric language sql immutable as
$$ select case when btrim(v) ~ '^-?[0-9]+(\.[0-9]+)?$' and length(btrim(v))<16 then btrim(v)::numeric end $$;

-- Saves one ECR with all its rows in one step. p.version is the version the app last saw, or null for a new ECR.
create or replace function save_ecr(p jsonb) returns jsonb language plpgsql as $$
declare pid uuid; did uuid; old ecrs; eid uuid:=(p->>'id')::uuid; res jsonb;
begin
 select * into old from ecrs where id=eid for update;
 if found and old.removed_at is null and old.version is distinct from (p->>'version')::int then
  return jsonb_build_object('conflict',true,'id',eid,'version',old.version,'updated_at',old.updated_at);
 end if;
 insert into projects(name) values(btrim(p->>'project')) on conflict (lower(name)) do update set name=excluded.name returning id into pid;
 if btrim(coalesce(p->>'department',''))<>'' then
  insert into departments(name) values(btrim(p->>'department')) on conflict (lower(name)) do update set name=excluded.name returning id into did;
 end if;
 insert into ecrs(id,project_id,department_id,name,position,building,room_x,room_y,settings,more)
 values(eid,pid,did,p->>'name',coalesce((p->>'position')::int,0),p->>'building',to_num(p->>'room_x')::int,to_num(p->>'room_y')::int,coalesce(p->'settings','{}'),coalesce(p->'more','{}'))
 on conflict (id) do update set project_id=excluded.project_id,department_id=excluded.department_id,name=excluded.name,position=excluded.position,building=excluded.building,
  room_x=excluded.room_x,room_y=excluded.room_y,settings=excluded.settings,more=excluded.more,version=ecrs.version+1,removed_at=null,updated_at=now();
 delete from equipment where ecr_id=eid; delete from cable_records where ecr_id=eid;
 insert into equipment(ecr_id,kind,position,tag,type,service,width,depth,height,floor,data)
 select eid,k.key,r.n,r.d->>'id',coalesce(r.d->>'type',r.d->>'rating'),r.d->>'service',to_num(r.d->>'width'),to_num(r.d->>'depth'),to_num(r.d->>'height'),to_num(r.d->>'floor')::int,r.d
 from jsonb_each(coalesce(p->'equipment','{}')) k, jsonb_array_elements(k.value) with ordinality r(d,n);
 insert into cable_records(ecr_id,table_name,position,data)
 select eid,k.key,r.n,r.d from jsonb_each(coalesce(p->'cables','{}')) k, jsonb_array_elements(k.value) with ordinality r(d,n);
 select jsonb_build_object('id',id,'version',version,'updated_at',updated_at) into res from ecrs where id=eid;
 return res;
end $$;

-- All ECRs of a project, in the form save_ecr takes.
create or replace function open_project(pid uuid) returns jsonb language sql stable as $$
 select jsonb_build_object('id',pr.id,'name',pr.name,'ecrs',coalesce((
  select jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'department',d.name,'building',e.building,'room_x',e.room_x,'room_y',e.room_y,'settings',e.settings,'more',e.more,'version',e.version,
   'equipment',coalesce((select jsonb_object_agg(kind,rows) from (select kind,jsonb_agg(data order by position) rows from equipment where ecr_id=e.id group by kind) q),'{}'),
   'cables',coalesce((select jsonb_object_agg(table_name,rows) from (select table_name,jsonb_agg(data order by position) rows from cable_records where ecr_id=e.id group by table_name) q),'{}'))
   order by e.position,e.created_at)
  from ecrs e left join departments d on d.id=e.department_id where e.project_id=pr.id and e.removed_at is null),'[]'))
 from projects pr where pr.id=pid $$;

create or replace view ecr_list as
 select e.id,e.name,p.id project_id,p.name project,d.name department,e.building,e.version,e.position,e.updated_at,
  (select count(*) from equipment q where q.ecr_id=e.id)::int equipment,
  (select count(*) from equipment q where q.ecr_id=e.id and kind='panels')::int panels,
  (select count(*) from cable_records q where q.ecr_id=e.id)::int cable_rows
 from ecrs e join projects p on p.id=e.project_id left join departments d on d.id=e.department_id where e.removed_at is null;
