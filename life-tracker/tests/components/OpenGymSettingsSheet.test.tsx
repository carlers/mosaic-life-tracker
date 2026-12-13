import React, { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OpenGymSettingsSheet from '../../src/components/modals/OpenGymSettingsSheet';

const { status, auth } = vi.hoisted(()=>({status:vi.fn(),auth:{id:'owner' as string|null}}));
vi.mock('../../src/lib/openGymPreviewClient',()=>({getOpenGymConnectionStatus:status}));
vi.mock('../../src/hooks/useAuth',()=>({useAuth:()=>({user:auth.id?{$id:auth.id}:null})}));
vi.mock('../../src/components/ui/BottomSheet',()=>({
  BottomSheet:({isOpen,title,children}:{isOpen:boolean;title:string;children:React.ReactNode})=>
    <section role="dialog" aria-label={title} data-open={isOpen}>{children}</section>,
}));

describe('OpenGym read-only connection status',()=>{
  beforeEach(()=>{status.mockReset();auth.id='owner';});
  it('does not attempt a token probe while closed or signed out',()=>{
    render(<OpenGymSettingsSheet isOpen={false} onClose={()=>{}}/>);
    expect(status).not.toHaveBeenCalled();
    auth.id=null;
    render(<OpenGymSettingsSheet isOpen onClose={()=>{}}/>);
    expect(status).not.toHaveBeenCalled();
  });
  it('displays verified owner read-only status without credential controls',async()=>{
    status.mockResolvedValue('connected');
    render(<OpenGymSettingsSheet isOpen onClose={()=>{}}/>);
    expect(await screen.findByText('Connected · Workouts: See only')).toBeInTheDocument();
    expect(status).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button',{name:'Disconnect'})).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
  it('exposes retry only when the source is unavailable',async()=>{
    status.mockRejectedValueOnce(Error('OpenGym unavailable')).mockResolvedValueOnce('connected');
    render(<OpenGymSettingsSheet isOpen onClose={()=>{}}/>);
    expect(await screen.findByText('OpenGym service unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Check again'}));
    await waitFor(()=>expect(status).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Connected · Workouts: See only')).toBeInTheDocument();
  });
  it('invalidates a connected result immediately on account switch',async()=>{
    status.mockResolvedValueOnce('connected').mockRejectedValueOnce(Error('OpenGym unavailable'));
    const view=render(<OpenGymSettingsSheet isOpen onClose={()=>{}}/>);
    expect(await screen.findByText('Connected · Workouts: See only')).toBeInTheDocument();
    auth.id='other';
    view.rerender(<OpenGymSettingsSheet isOpen onClose={()=>{}}/>);
    expect(screen.queryByText('Connected · Workouts: See only')).toBeNull();
    expect(await screen.findByText('OpenGym service unavailable')).toBeInTheDocument();
    expect(status).toHaveBeenCalledTimes(2);
  });
  it('ignores an old owner response after a pending owner switch',async()=>{
    let resolveOld!: (value:string)=>void;
    status.mockImplementationOnce(()=>new Promise(resolve=>{resolveOld=resolve;}))
      .mockRejectedValueOnce(Error('OpenGym unavailable'));
    const view=render(<OpenGymSettingsSheet isOpen onClose={()=>{}}/>);
    auth.id='other';
    view.rerender(<OpenGymSettingsSheet isOpen onClose={()=>{}}/>);
    expect(await screen.findByText('OpenGym service unavailable')).toBeInTheDocument();
    resolveOld('connected');
    await waitFor(()=>expect(screen.queryByText('Connected · Workouts: See only')).toBeNull());
  });
  it('does not reuse connection status after closing and reopening',async()=>{
    let resolveAgain!: (value:string)=>void;
    status.mockResolvedValueOnce('connected')
      .mockImplementationOnce(()=>new Promise(resolve=>{resolveAgain=resolve;}));
    const Harness=()=>{
      const [open,setOpen]=useState(true);
      return <>
        <button onClick={()=>setOpen(true)}>Reopen OpenGym</button>
        <OpenGymSettingsSheet isOpen={open} onClose={()=>setOpen(false)}/>
      </>;
    };
    render(<Harness/>);
    expect(await screen.findByText('Connected · Workouts: See only')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Close'}));
    fireEvent.click(screen.getByRole('button',{name:'Reopen OpenGym'}));
    expect(screen.queryByText('Connected · Workouts: See only')).toBeNull();
    expect(screen.getByText('Checking connection…')).toBeInTheDocument();
    resolveAgain('connected');
    expect(await screen.findByText('Connected · Workouts: See only')).toBeInTheDocument();
    expect(status).toHaveBeenCalledTimes(2);
  });
});
