// Authenticated beta server. No paid AI routes are enabled.
// Deploy only after validation of hosted Auth and redirect settings.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import {fresh,type State} from '../_shared/engine.ts';
import {mutateSession,SessionError,type SessionCommand} from '../_shared/session.ts';
const url=Deno.env.get('SUPABASE_URL')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const origin=Deno.env.get('ZABAN_APP_ORIGIN')||'https://auveenhajar.github.io';
const redirect=Deno.env.get('ZABAN_INVITE_REDIRECT')||origin+'/Zaban/';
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
 if(authError||!user||!user.email_confirmed_at)return json({error:'Authentication required'},401);
 let {data:profile}=await admin.from('profiles').select('id,name,role,status,monthly_limit_cents').eq('id',user.id).maybeSingle();
 if(!profile&&user.email&&user.email_confirmed_at){
  const {data:claimed,error}=await admin.rpc('claim_zaban_owner',{p_user:user.id,p_email:user.email.toLowerCase()});
  if(error)return json({error:'Account activation unavailable'},503);
  if(claimed){const r=await admin.from('profiles').select('id,name,role,status,monthly_limit_cents').eq('id',user.id).single();profile=r.data;}
 }
 if(profile?.status!=='active')return json({error:'Inactive account'},403);
 try{
  const raw=await req.text();if(raw.length>9000)return json({error:'Request too large'},413);
  const body=JSON.parse(raw);const action=body.action;
  if(action==='me'||['start','answer','finish','word','goal','flag','freeze'].includes(action)){
   let {data:row,error}=await admin.from('learner_state').select('state,revision').eq('user_id',user.id).maybeSingle();
   if(error)return json({error:'Progress unavailable'},503);
   if(!row){
    const initial=fresh(); if(typeof body.timezone==='string'){try{new Intl.DateTimeFormat('en',{timeZone:body.timezone});initial.prefs.timezone=body.timezone}catch{}}
    const {error:createError}=await admin.from('learner_state').upsert({user_id:user.id,state:initial},{onConflict:'user_id',ignoreDuplicates:true});if(createError)return json({error:'Progress initialization failed'},503);
    const r=await admin.from('learner_state').select('state,revision').eq('user_id',user.id).single();if(r.error||!r.data)return json({error:'Progress unavailable'},503);row=r.data;
   }
   if(action==='me')return json({profile,state:row.state,revision:row.revision});
   const state=row.state as State;let next:State;
   try{next=mutateSession(state,body as SessionCommand,new Date())}catch(e){if(e instanceof SessionError)return json({error:e.message},409);throw e}
   if(next===state)return json({profile,state,revision:row.revision});
   const {data:saved,error:writeError}=await admin.from('learner_state').update({state:next,revision:row.revision+1,updated_at:new Date().toISOString()}).eq('user_id',user.id).eq('revision',row.revision).select('state,revision').maybeSingle();
   if(writeError)return json({error:'Could not save progress'},503);if(!saved)return json({error:'Progress changed on another device. Refresh and resume.'},409);
   return json({profile,state:saved.state,revision:saved.revision});
  }
  if(action==='accounts'){
   if(profile.role!=='admin')return json({error:'Administrator required'},403);
   const {data,error}=await admin.from('profiles').select('id,name,role,status,monthly_limit_cents').order('created_at');if(error)return json({error:'Cannot load accounts'},503);return json({accounts:data});
  }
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
   const tables=['learner_state','attempts','review_cards','lesson_progress','daily_activity','learner_preferences','saved_vocabulary'] as const;
   const result:Record<string,unknown>={};
   for(const table of tables){const {data,error}=await admin.from(table).select('*').eq('user_id',user.id);if(error)return json({error:'Export incomplete'},500);result[table]=data;}
   return json(result);
  }
  // Fail closed; no paid calls or untrusted grading until model/rate configuration and live verification.
  if(['grade','generate','tutor','audio','transcribe'].includes(action))return json({error:'AI integration not enabled in this milestone'},503);
  return json({error:'Unsupported action'},400);
 }catch{return json({error:'Invalid or failed request'},400)}
});
