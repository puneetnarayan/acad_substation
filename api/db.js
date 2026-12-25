/* Server side of the database (Neon Postgres), run by Vercel at /api/db. The connection details never reach the browser.
   Settings, in the Vercel project under Environment Variables:
   DATABASE_URL      connection string of the Neon database
   APP_ACCESS_CODE   the code users type in the app, at least 12 characters. Without it nothing is served.
   NEON_PROJECT_ID, NEON_API_KEY   optional: a project-scoped Neon key, for the network transfer and compute figures.
   Tables: db/schema.sql. */
import {neon} from "@neondatabase/serverless";
import {timingSafeEqual,createHash} from "node:crypto";

// What each Neon plan includes per project and month. Source: neon.com/docs/introduction/plans, read on 25-Dec-2026.
const GB=1e9,PLANS={free:{name:"Free",transfer:5*GB,compute:100},launch:{name:"Launch",transfer:500*GB},scale:{name:"Scale",transfer:500*GB}};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const hash=v=>createHash("sha256").update(String(v)).digest();
const UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function refuse(request,query){
 const code=process.env.APP_ACCESS_CODE||"",missing=[["DATABASE_URL",process.env.DATABASE_URL],["APP_ACCESS_CODE",code.length>=12]].filter(x=>!x[1]).map(x=>x[0]);
 // While only the code is missing, say whether the database answers, so that the set-up can be checked. No data are given.
 if(missing.length){const reached=process.env.DATABASE_URL?await query("select 1").then(()=>true,e=>{console.error(e);return false}):undefined;return json({error:"The database is not set up yet.",missing,reached},503)}
 const given=(request.headers.get("authorization")||"").replace(/^Bearer /,"");
 return timingSafeEqual(hash(given),hash(code))?null:json({error:"The access code is not correct."},401);
}
const sizeOf=t=>{const m=/^([\d.]+)\s*([kMGT]?)B$/.exec(t||"");return m?Number(m[1])*1024**" kMGT".indexOf(m[2]||" "):null};

async function usage(q){
 const [r]=await q("select current_database() db,pg_database_size(current_database())::float8 used,current_setting('neon.max_cluster_size',true) max,(select count(*) from ecr_list)::int ecrs,(select count(*) from projects)::int projects,(select count(*) from departments)::int departments");
 const out={name:r.db,storage:{used:r.used,allowed:sizeOf(r.max)},counts:{projects:r.projects,departments:r.departments,ecrs:r.ecrs}};
 const key=process.env.NEON_API_KEY,id=process.env.NEON_PROJECT_ID;if(!key||!id)return {...out,noUsageKey:true};
 try{
  const a=await fetch("https://console.neon.tech/api/v2/projects/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key,Accept:"application/json"},signal:AbortSignal.timeout(8000)});
  if(!a.ok)throw new Error("Neon answered "+a.status);
  const {project:p}=await a.json(),kind=String(p.owner?.subscription_type||"").split("_")[0],plan=PLANS[kind]||(p.branch_logical_size_limit_bytes===1024**3?PLANS.free:null);
  const day=v=>v&&!v.startsWith("0001")?v:null;
  return {...out,project:p.name,region:p.region_id,plan:plan?.name||null,transfer:{used:p.data_transfer_bytes??null,allowed:plan?.transfer||null},compute:{used:p.compute_time_seconds==null?null:p.compute_time_seconds/3600,allowed:plan?.compute||null},period:{from:day(p.consumption_period_start),to:day(p.consumption_period_end)}};
 }catch(e){return {...out,usageError:String(e.message||e)}}
}

/* query(text, params) returns rows. Kept apart from the driver so that it can be tested with any Postgres. */
export async function handle(request,query){
 const no=await refuse(request,query);if(no)return no;
 try{
  const url=new URL(request.url),what=url.searchParams.get("what");
  if(request.method==="GET"){
   if(what==="usage")return json(await usage(query));
   if(what==="list")return json({ecrs:await query("select * from ecr_list order by lower(project),position,lower(name)"),departments:(await query("select name from departments order by lower(name)")).map(r=>r.name)});
   if(what==="project"){const id=url.searchParams.get("id")||"";if(!UUID.test(id))return json({error:"Unknown project."},400);const [r]=await query("select open_project($1::uuid) p",[id]);return r?.p?json(r.p):json({error:"This project is not in the database."},404)}
   return json({error:"Unknown request."},400);
  }
  const b=await request.json().catch(()=>null);if(!b||typeof b!=="object")return json({error:"The request could not be read."},400);
  if(!UUID.test(b.ecr?.id||b.id||""))return json({error:"The ECR has no valid number."},400);
  if(b.action==="save"){
   if(!String(b.ecr.project||"").trim()||!String(b.ecr.name||"").trim())return json({error:"Enter the plant name and the ECR name first."},400);
   const [r]=await query("select save_ecr($1::jsonb) r",[JSON.stringify(b.ecr)]);return json(r.r,r.r.conflict?409:200);
  }
  if(b.action==="remove"){await query("update ecrs set removed_at=now(),version=version+1,updated_at=now() where id=$1::uuid",[b.id]);return json({ok:true})}
  return json({error:"Unknown request."},400);
 }catch(e){console.error(e);return json({error:"The database could not complete the request."},500)}
}
const run=request=>{const url=process.env.DATABASE_URL,sql=url&&neon(url);return handle(request,(text,params=[])=>sql.query(text,params))};
export const GET=run,POST=run;
