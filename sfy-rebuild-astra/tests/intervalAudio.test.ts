import { expect,it,vi } from "vitest";
import { getChimes } from "@/lib/chimes";
import { holdScreen } from "@/lib/holdScreen";

it("reacquires when visible and releases a grant received after close",async()=>{
  const page=Object.assign(new EventTarget(),{visibilityState:"visible"});
  const release=vi.fn(async()=>{});
  const request=vi.fn(async()=>({release}));
  const stop=holdScreen({request} as unknown as WakeLock,page as unknown as Document);
  await Promise.resolve();
  page.visibilityState="hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  expect(release).toHaveBeenCalledTimes(1);
  page.visibilityState="visible";
  page.dispatchEvent(new Event("visibilitychange"));
  stop();
  await Promise.resolve();
  expect(release).toHaveBeenCalledTimes(2);
  page.dispatchEvent(new Event("visibilitychange"));
  expect(request).toHaveBeenCalledTimes(2);
});

it("uses Web Audio for single and triple sample playback and shares the Bluetooth pilot",async()=>{
  const play=vi.fn(), disconnect=vi.fn();
  const node={connect:()=>node,start:vi.fn(),stop:vi.fn(),disconnect,threshold:{},ratio:{},
    frequency:{},gain:{setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()}};
  class Context {
    currentTime=5;
    createDynamicsCompressor=()=>node;
    createOscillator=()=>node;
    createGain=()=>node;
    createBufferSource=()=>({...node,start:play,playbackRate:{}});
    decodeAudioData=async()=>({});
  }
  const fetchBell=vi.fn(async()=>({arrayBuffer:async()=>new ArrayBuffer(0)}));
  vi.stubGlobal("window",{AudioContext:Context});
  vi.stubGlobal("fetch",fetchBell);
  try {
    const audio=getChimes();
    audio.unlock();
    expect(fetchBell).toHaveBeenCalledWith("/bell.mp3");
    await new Promise(resolve=>setTimeout(resolve,0));
    audio.keepAliveStart(); audio.keepAliveStart();
    audio.keepAliveStop();
    expect(disconnect).not.toHaveBeenCalled();
    audio.bell(); audio.victory();
    expect(play.mock.calls).toEqual([[5],[5],[5.45],[5.9]]);
    audio.keepAliveStop();
    expect(disconnect).toHaveBeenCalledTimes(2);
  } finally { vi.unstubAllGlobals(); }
});
