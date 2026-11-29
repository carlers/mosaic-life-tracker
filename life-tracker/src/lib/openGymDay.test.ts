import { describe, it, expect } from 'vitest';
import { isOpenGymDay, parseOpenGymDay } from './openGymDay';
const w={id:'w_01',day:'2026-11-29',title:'Push',durationSeconds:3600,exerciseCount:4,completedSets:12};
describe('OpenGym private day contract',()=>{
  it('rejects invalid/overflow days',()=>{
    expect(isOpenGymDay('2026-02-30')).toBe(false);
    expect(isOpenGymDay('2026-11-29')).toBe(true);
    expect(isOpenGymDay('2026-11-29T00:00Z')).toBe(false);
  });
  it('strips all unapproved private fields',()=>{
    expect(parseOpenGymDay({day:w.day,rev:1,items:[{...w,notes:'PRIVATE',media:['secret']}]},w.day))
      .toEqual({day:w.day,rev:1,items:[w]});
  });
  it('rejects forged/duplicate/wrong-day/oversize records',()=>{
    const page=(items:unknown[])=>({day:w.day,rev:1,items});
    expect(()=>parseOpenGymDay(page([w,w]),w.day)).toThrow();
    expect(()=>parseOpenGymDay(page([{...w,id:'../../x'}]),w.day)).toThrow();
    expect(()=>parseOpenGymDay(page([{...w,day:'2026-11-28'}]),w.day)).toThrow();
    expect(()=>parseOpenGymDay(page([{...w,completedSets:Infinity}]),w.day)).toThrow();
    expect(()=>parseOpenGymDay({...page([w]),rev:-1},w.day)).toThrow();
  });
  it('keeps distinct same-day workout IDs separate',()=>{
    expect(parseOpenGymDay({day:w.day,rev:1,items:[w,{...w,id:'w_02'}]},w.day).items.map(i=>i.id))
      .toEqual(['w_01','w_02']);
  });
});
