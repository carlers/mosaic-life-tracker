import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OpenGymDayActivity from '../../src/components/home/views/OpenGymDayActivity';

const { fetchDay, auth } = vi.hoisted(() => ({fetchDay: vi.fn(),auth:{id:'owner' as string|null}}));
vi.mock('../../src/hooks/useAuth', () => ({useAuth:()=>({user:auth.id?{$id:auth.id}:null})}));
vi.mock('../../src/lib/openGymPreviewClient',()=>({getOpenGymDay:fetchDay}));

const workouts={day:'2026-11-29',rev:5,items:[{
  id:'w_1',day:'2026-11-29',title:'Upper strength',
  durationSeconds:3600,exerciseCount:4,completedSets:12,
}]};

describe('OpenGym transient private Day View',()=>{
  beforeEach(()=>{fetchDay.mockReset();auth.id='owner';});
  it('makes no provider request for a friend calendar',()=>{
    render(<OpenGymDayActivity date="2026-11-29" currentUserId="friend"/>);
    expect(fetchDay).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('OpenGym workouts')).toBeNull();
  });
  it('renders only normalized read-only session fields',async()=>{
    fetchDay.mockResolvedValue(workouts);
    render(<OpenGymDayActivity date="2026-11-29" currentUserId="owner"/>);
    expect(await screen.findByText('Upper strength')).toBeInTheDocument();
    expect(screen.getByText(/4 exercises/)).toBeInTheDocument();
    expect(screen.getByText(/12 completed sets/)).toBeInTheDocument();
    expect(screen.getByText('Read-only')).toBeInTheDocument();
    expect(fetchDay).toHaveBeenCalledOnce();
    expect(fetchDay).toHaveBeenCalledWith('2026-11-29');
  });
  it('hides a verified previous day immediately without requiring a remount',async()=>{
    let resolveNext!: (value: unknown)=>void;
    fetchDay.mockResolvedValueOnce(workouts)
      .mockImplementationOnce(()=>new Promise(resolve=>{resolveNext=resolve;}));
    const view=render(<OpenGymDayActivity date="2026-11-29" currentUserId="owner"/>);
    expect(await screen.findByText('Upper strength')).toBeInTheDocument();
    view.rerender(<OpenGymDayActivity date="2026-11-30" currentUserId="owner"/>);
    expect(screen.queryByText('Upper strength')).toBeNull();
    expect(fetchDay).toHaveBeenCalledTimes(2);
    resolveNext({day:'2026-11-30',rev:6,items:[]});
    await waitFor(()=>expect(screen.queryByText('Upper strength')).toBeNull());
  });
  it('never renders an old owner session during a same-component account switch',async()=>{
    let resolveNext!: (value: unknown)=>void;
    fetchDay.mockResolvedValueOnce(workouts)
      .mockImplementationOnce(()=>new Promise(resolve=>{resolveNext=resolve;}));
    const view=render(<OpenGymDayActivity date="2026-11-29" currentUserId="owner"/>);
    expect(await screen.findByText('Upper strength')).toBeInTheDocument();
    auth.id='another_owner';
    view.rerender(<OpenGymDayActivity date="2026-11-29" currentUserId="another_owner"/>);
    expect(screen.queryByText('Upper strength')).toBeNull();
    expect(fetchDay).toHaveBeenCalledTimes(2);
    resolveNext({day:'2026-11-29',rev:6,items:[{
      id:'w_new',day:'2026-11-29',title:'New account workout',
      durationSeconds:null,exerciseCount:1,completedSets:2,
    }]});
    expect(await screen.findByText('New account workout')).toBeInTheDocument();
    expect(screen.queryByText('Upper strength')).toBeNull();
  });
  it('ignores an old pending owner response after account switch',async()=>{
    let resolveOld!: (value:unknown)=>void;
    fetchDay.mockImplementationOnce(()=>new Promise(resolve=>{resolveOld=resolve;}))
      .mockResolvedValueOnce({day:'2026-11-29',rev:6,items:[]});
    const view=render(<OpenGymDayActivity date="2026-11-29" currentUserId="owner"/>);
    auth.id='another_owner';
    view.rerender(<OpenGymDayActivity date="2026-11-29" currentUserId="another_owner"/>);
    resolveOld(workouts);
    await waitFor(()=>expect(fetchDay).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Upper strength')).toBeNull();
  });
  it('offers a bounded explicit retry on offline failure',async()=>{
    fetchDay.mockRejectedValueOnce(Error('Offline')).mockResolvedValueOnce(workouts);
    render(<OpenGymDayActivity date="2026-11-29" currentUserId="owner"/>);
    expect(await screen.findByText('OpenGym requires a connection.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Retry OpenGym workouts'}));
    await screen.findByText('Upper strength');
    expect(fetchDay).toHaveBeenCalledTimes(2);
  });
});
