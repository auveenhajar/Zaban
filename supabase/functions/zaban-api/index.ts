// Initial server adapter; NOT deployed or exercised against a live project.
// Keep disabled until user authorizes infrastructure and API usage.
import { createClient } from 'npm:@supabase/supabase-js@2';
const url=Deno.env.get('SUPABASE_URL')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const origin=Deno.env.get('ZABAN_APP_ORIGIN')||'http://localhost:5173';
const redirect=Deno.env.get('ZABAN_INVITE_REDIRECT')||origin;
const admin=createClient(url,service,{auth:{persistSession:false}});
const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, content-type, apikey, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
const json=(value:unknown,status=200)=>Response.json(value,{status,headers});
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return json({error:'Forbidden origin'},403);
 if(Deno.env.get('ZABAN_SERVER_ENABLED')!=='true')return json({error:'Server integration disabled'},503);
 const token=req.headers.get('authorization')?.replace(/^Bearer /i,'');
 if(!token)return json({error:'Authentication required'},401);
 const {data:{user},error:authError}=await admin.auth.getUser(token);
 if(authError||!user)return json({error:'Authentication required'},401);
 const {data:profile}=await admin.from('profiles').select('id,role,status').eq('id',user.id).single();
 if(profile?.status!=='active')return json({error:'Inactive account'},403);
 try{
  const body=await req.json();const action=body.action;
  if(action==='invite'){
   if(profile.role!=='admin')return json({error:'Administrator required'},403);
   const email=String(body.email||'').trim().toLowerCase(),name=String(body.name||'').trim();
   if(!email.includes('@')||email.length>254||!name||name.length>80)return json({error:'Invalid invitation'},400);
   const budget=Number(body.budget_cents??500);if(!Number.isInteger(budget)||budget<0||budget>10000)return json({error:'Invalid budget'},400);
   // Auth provider owns the one-time invitation link lifecycle; public signup remains disabled.
   const {data,error}=await admin.auth.admin.generateLink({type:'invite',email,options:{redirectTo:redirect,data:{name}}});
   if(error||!data.user)return json({error:'Invite could not be created'},409);
   const {error:profileError}=await admin.from('profiles').insert({id:data.user.id,name,role:'learner',monthly_limit_cents:budget});
   if(profileError)return json({error:'Invite generated but account registration failed; review manually'},409);
   await admin.from('audit_logs').insert({actor:user.id,action:'invite_created',details:{target:data.user.id}});
   return json({invite_url:data.properties.action_link,user_id:data.user.id});
  }
  if(action==='account_status'){
   if(profile.role!=='admin')return json({error:'Administrator required'},403);
   if(!['active','suspended'].includes(body.status)||typeof body.user_id!=='string'||body.user_id===user.id)return json({error:'Invalid status request'},400);
   const {data,error}=await admin.from('profiles').update({status:body.status}).eq('id',body.user_id).eq('role','learner').select('id').maybeSingle();
   if(error||!data)return json({error:'Account not found'},404);
   await admin.from('audit_logs').insert({actor:user.id,action:'account_status',details:{target:data.id,status:body.status}});
   return json({ok:true});
  }
  if(action==='export'){
   const tables=['attempts','review_cards','lesson_progress','daily_activity','learner_preferences','saved_vocabulary'] as const;
   const result:Record<string,unknown>={};
   for(const table of tables){const {data,error}=await admin.from(table).select('*').eq('user_id',user.id);if(error)return json({error:'Export incomplete'},500);result[table]=data;}
   return json(result);
  }
  // Fail closed; no paid calls or untrusted grading until model/rate configuration and live verification.
  if(['grade','generate','tutor','audio','transcribe'].includes(action))return json({error:'AI integration not enabled in this milestone'},503);
  return json({error:'Unsupported action'},400);
 }catch{return json({error:'Invalid or failed request'},400)}
});
