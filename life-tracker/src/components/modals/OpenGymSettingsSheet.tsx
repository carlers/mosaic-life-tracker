import { useEffect, useState } from 'react';
import { BottomSheet } from '../ui/BottomSheet';
import { useAuth } from '../../hooks/useAuth';
import { getOpenGymConnectionStatus } from '../../lib/openGymPreviewClient';

type Connection = 'checking'|'connected'|'reconnect'|'offline'|'unavailable';
type Probe = {ownerId:string;attempt:number;mode:Connection};
export default function OpenGymSettingsSheet({isOpen,onClose}:{
  isOpen:boolean;onClose:()=>void;
}) {
  const {user}=useAuth();
  const ownerId=user?.$id??null;
  const [attempt,setAttempt]=useState(0);
  const [probe,setProbe]=useState<Probe|null>(null);
  // Only a check from this account and this open/retry session can be displayed.
  const connection:Connection=!ownerId?'unavailable':
    probe?.ownerId===ownerId&&probe.attempt===attempt?probe.mode:'checking';
  useEffect(()=>{
    if(!isOpen||!ownerId)return;
    let active=true;
    getOpenGymConnectionStatus().then(()=>{
      if(active)setProbe({ownerId,attempt,mode:'connected'});
    }).catch(error=>{
      if(!active)return;
      setProbe({ownerId,attempt,mode:error instanceof Error && error.message==='Reconnect OpenGym'?'reconnect':
        error instanceof Error && error.message==='Offline'?'offline':'unavailable'});
    });
    return ()=>{active=false;};
  },[isOpen,attempt,ownerId]);
  const close=()=>{setAttempt(n=>n+1);onClose();};
  return <BottomSheet isOpen={isOpen} onClose={close}
    title="OpenGym" height="auto" pullDownToDismiss>
    <div className="space-y-4 px-4 pb-10 pt-3 text-sm">
      <p className="text-secondary">Read-only, owner-private pilot</p>
      <section aria-label="OpenGym connection status" className="rounded-xl border border-border px-3 py-3">
        <p role="status" aria-live="polite">
          {connection==='checking'?'Checking connection…':
            connection==='connected'?'Connected · Workouts: See only':
            connection==='reconnect'?'Connection revoked or insufficient read permission':
            connection==='offline'?'Offline · connection not checked':'OpenGym service unavailable'}
        </p>
        <button type="button" onClick={()=>setAttempt(n=>n+1)}
          disabled={connection==='checking'||!ownerId} className="mt-2 rounded-lg border border-border px-3 py-2
            disabled:opacity-50">Check again</button>
      </section>
      <p>Completed sessions appear on your selected Day View without
        creating tasks or Diary entries. OpenGym remains the source of record.</p>
      <p className="text-secondary">The first pilot uses a privately enrolled account,
        not a browser token. To disconnect, revoke the Workouts: See token in
        OpenGym Settings → Integrations → API tokens. No secrets are stored here.</p>
      <button type="button" onClick={close}
        className="rounded-xl border border-border px-4 py-2">Close</button>
    </div>
  </BottomSheet>;
}
