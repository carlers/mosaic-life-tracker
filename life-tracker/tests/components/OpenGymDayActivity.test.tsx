import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OpenGymDayActivity from '../../src/components/home/views/OpenGymDayActivity';

const { fetchDay } = vi.hoisted(() => ({fetchDay: vi.fn()}));
vi.mock('../../src/hooks/useAuth', () => ({useAuth:()=>({user:{$id:'owner'}})}));
vi.mock('../../src/lib/openGymPreviewClient',()=>({getOpenGymDay:fetchDay}));

const workouts={day:'2026-11-29',rev:5,items:[{
  id:'w_1',day:'2026-11-29',title:'Upper strength',
  durationSeconds:3600,exerciseCount:4,completedSets:12,
}]};

describe('OpenGym transient private Day View',()=>{
  beforeEach(()=>fetchDay.mockReset());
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
  it('does not render an old day response after moving to a new day',async()=>{
    let resolveOld!: (value: unknown)=>void;
    fetchDay.mockImplementation((day:string)=>day==='2026-11-29'
      ?new Promise(resolve=>{resolveOld=resolve;})
      :Promise.resolve({day:'2026-11-30',rev:6,items:[]}));
    const view=render(<OpenGymDayActivity key="owner:2026-11-29"
      date="2026-11-29" currentUserId="owner"/>);
    view.rerender(<OpenGymDayActivity key="owner:2026-11-30"
      date="2026-11-30" currentUserId="owner"/>);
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
