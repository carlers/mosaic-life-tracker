import React, { useEffect, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { getOpenGymDay } from '../../../lib/openGymPreviewClient';
import type { OpenGymActivity } from '../../../lib/openGymDay';

type Status = {mode:'loading'|'ready'|'empty'|'error';items:OpenGymActivity[];message?:string};
export default function OpenGymDayActivity({date,currentUserId}:{date:string;currentUserId:string}) {
  const {user}=useAuth();
  const allowed=!!user?.$id&&user.$id===currentUserId;
  const [status,setStatus]=useState<Status>({mode:'loading',items:[]});
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!allowed)return;
    let active=true;
    setStatus({mode:'loading',items:[]});
    getOpenGymDay(date).then(page=>{
      if(active)setStatus({mode:page.items.length?'ready':'empty',items:page.items});
    }).catch(error=>{
      if(!active)return;
      const message=error instanceof Error&&error.message==='Offline'?'OpenGym requires a connection.':
        error instanceof Error&&error.message==='Reconnect OpenGym'?'Reconnect OpenGym.':'OpenGym is unavailable.';
      setStatus({mode:'error',items:[],message});
    });
    return ()=>{active=false;};
  },[date,allowed,currentUserId,revision]);
  if(!allowed||status.mode==='loading'||status.mode==='empty')return null;
  if(status.mode==='error')return <section aria-label="OpenGym workouts" className="my-3 rounded-2xl border border-white/10 px-3 py-2">
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{status.message}</span>
      <button type="button" onClick={()=>setRevision(v=>v+1)}
        aria-label="Retry OpenGym workouts" className="rounded-lg px-2 py-1">Retry</button>
    </div>
  </section>;
  return <section aria-label="OpenGym workouts" data-testid="opengym-day-activity"
    className="my-3 rounded-2xl border border-white/15 bg-white/5 px-3 py-3">
    <header className="mb-2 flex items-center gap-2 text-sm font-medium">
      <Dumbbell size={16} aria-hidden="true"/><span>OpenGym workouts</span>
      <span className="ml-auto text-xs opacity-65">Read-only</span>
    </header>
    <div className="space-y-2">{status.items.map(item=><article key={item.id}
      className="rounded-xl bg-white/5 px-3 py-2">
      <h4 className="truncate text-sm font-medium">{item.title}</h4>
      <p className="text-xs opacity-70">{item.exerciseCount} exercises · {item.completedSets} completed sets
        {item.durationSeconds===null?'':' · '+Math.round(item.durationSeconds/60)+' min'}</p>
    </article>)}</div>
  </section>;
}
