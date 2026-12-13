import { ExecutionMethod } from 'appwrite';
import { APPWRITE_PROJECT_ID } from './appwriteConfig';
import { getConnectivitySnapshot } from './connectivity';
import { guardedFunctions } from './sdk';
import { isOpenGymDay, parseOpenGymDay, type OpenGymDay } from './openGymDay';
const PREVIEW='6ae94a2100014d01f5ed', FUNCTION='opengym_activity_preview';
export const OPEN_GYM_PREVIEW_AVAILABLE = APPWRITE_PROJECT_ID===PREVIEW &&
  import.meta.env.VITE_OPENGYM_ACTIVITY_FUNCTION_ID===FUNCTION;
export async function getOpenGymDay(day: string): Promise<OpenGymDay> {
  if(!OPEN_GYM_PREVIEW_AVAILABLE) throw Error('OpenGym pilot disabled');
  if(!isOpenGymDay(day)) throw Error('Invalid OpenGym day');
  if(getConnectivitySnapshot().status!=='online') throw Error('Offline');
  const r=await guardedFunctions.createExecution({functionId:FUNCTION,
    body:JSON.stringify({action:'day',day}),async:false,xpath:'/',method:ExecutionMethod.POST});
  if(r.status!=='completed'||r.responseStatusCode!==200){
    const e=new Error([401,403,424].includes(r.responseStatusCode)?'Reconnect OpenGym':'OpenGym unavailable');
    (e as Error & {status?:number}).status=r.responseStatusCode;throw e;
  }
  try{return parseOpenGymDay(JSON.parse(r.responseBody),day);}
  catch{throw Error('OpenGym data incompatible');}
}

/** Only probes the authenticated private pilot's read-only scope; no history. */
export async function getOpenGymConnectionStatus(): Promise<'connected'> {
  if(!OPEN_GYM_PREVIEW_AVAILABLE) throw Error('OpenGym pilot disabled');
  if(getConnectivitySnapshot().status!=='online') throw Error('Offline');
  const r=await guardedFunctions.createExecution({
    functionId:FUNCTION,
    body:JSON.stringify({action:'status'}),
    async:false,xpath:'/',method:ExecutionMethod.POST,
  });
  if(r.status!=='completed'||r.responseStatusCode!==200)
    throw Error([401,403,424].includes(r.responseStatusCode)?'Reconnect OpenGym':'OpenGym unavailable');
  try {
    const response:unknown=JSON.parse(r.responseBody);
    if(!response||typeof response!=='object'||Array.isArray(response)||
       (response as {status?:unknown}).status!=='connected'||
       (response as {readOnly?:unknown}).readOnly!==true) throw Error('unverified');
    return 'connected';
  } catch { throw Error('OpenGym status incompatible'); }
}
