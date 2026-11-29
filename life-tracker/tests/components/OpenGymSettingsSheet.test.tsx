import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OpenGymSettingsSheet from '../../src/components/modals/OpenGymSettingsSheet';

const { status } = vi.hoisted(()=>({status:vi.fn()}));
vi.mock('../../src/lib/openGymPreviewClient',()=>({getOpenGymConnectionStatus:status}));
vi.mock('../../src/components/ui/BottomSheet',()=>({
  BottomSheet:({isOpen,title,children}:{isOpen:boolean;title:string;children:React.ReactNode})=>
    <section role="dialog" aria-label={title} data-open={isOpen}>{children}</section>,
}));

describe('OpenGym read-only connection status',()=>{
  beforeEach(()=>status.mockReset());
  it('does not attempt a token probe while closed',()=>{
    render(<OpenGymSettingsSheet isOpen={false} onClose={()=>{}}/>);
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
});
