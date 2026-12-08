import { useEffect, useRef, useState } from 'react';
import { groupDetailApi } from './group-detail-api';
import { getApiErrorMessage } from '../../services/api-error';

// A single playing video in the group feed; moderation previews do not use this component.
let active: { element: HTMLVideoElement; pause: () => void } | null = null;

export function GroupFeedVideo({scope,gid,pid,mid,autoplay=true}: {
  scope:string; gid:string; pid:string; mid:string; autoplay?:boolean;
}) {
  const marker = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const manualPause = useRef(false);
  const systemPause = useRef(false);
  const phase = useRef<'initial'|'sample'|'reset'|'ready'>('initial');
  const [wanted,setWanted] = useState(false);
  const [visible,setVisible] = useState(false);
  const [src,setSrc] = useState('');
  const [poster,setPoster] = useState('');
  const [ready,setReady] = useState(false);
  const [error,setError] = useState('');
  const [attempt,setAttempt] = useState(0);
  const [muted,setMuted] = useState(true);
  const [blocked,setBlocked] = useState(false);
  const timeout = useRef<number|undefined>(undefined);

  function pauseForSystem(v:HTMLVideoElement) {
    if (!v.paused) { systemPause.current = true; v.pause(); }
  }
  function capture(v:HTMLVideoElement) {
    if (!v.videoWidth || !v.videoHeight) return;
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));
      canvas.width = Math.max(1,Math.round(v.videoWidth*scale));
      canvas.height = Math.max(1,Math.round(v.videoHeight*scale));
      const context = canvas.getContext('2d');
      if (!context) return;
      context.drawImage(v,0,0,canvas.width,canvas.height);
      const image = canvas.toDataURL('image/jpeg',0.8);
      if (image.startsWith('data:image/jpeg;')) setPoster(image);
    } catch { /* Native frame is the fallback; no external placeholder image. */ }
  }
  function finish() {
    if (timeout.current !== undefined) window.clearTimeout(timeout.current);
    timeout.current = undefined;
    phase.current = 'ready'; setReady(true);
  }
  function loaded(v:HTMLVideoElement) {
    if (phase.current !== 'initial') return;
    capture(v);
    if (!Number.isFinite(v.duration) || v.duration < 0.25) { finish(); return; }
    phase.current = 'sample';
    // Seek only before playback. A failed or slow seek must not block manual playback.
    timeout.current = window.setTimeout(() => {
      if (phase.current === 'ready') return;
      try { v.currentTime = 0; } catch { /* retain decoded frame */ }
      finish();
    }, 2500);
    try { v.currentTime = Math.min(1,v.duration/2); } catch { finish(); }
  }
  function seeked(v:HTMLVideoElement) {
    if (phase.current === 'sample') {
      capture(v); phase.current = 'reset';
      try { v.currentTime = 0; } catch { finish(); }
    } else if (phase.current === 'reset') finish();
  }
  useEffect(() => {
    const el = marker.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      const inView = entry.isIntersecting && entry.intersectionRatio >= 0.6;
      setVisible(inView);
      if (entry.isIntersecting) setWanted(true);
    },{threshold:[0,0.6]});
    observer.observe(el);
    return () => observer.disconnect();
  },[]);
  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController(); let url = '';
    phase.current = 'initial'; manualPause.current = false; systemPause.current = false;
    setError(''); setSrc(''); setPoster(''); setReady(false); setBlocked(false); setMuted(true);
    void groupDetailApi.video(scope,gid,pid,mid,controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob); setSrc(url);
    }).catch(e => { if (!controller.signal.aborted) setError(getApiErrorMessage(e)); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  },[wanted,scope,gid,pid,mid,attempt]);
  useEffect(() => {
    const v = player.current;
    if (!v) return;
    return () => {
      pauseForSystem(v);
      if (active?.element === v) active = null;
      if (timeout.current !== undefined) window.clearTimeout(timeout.current);
      timeout.current = undefined;
    };
  },[src]);
  useEffect(() => {
    const v = player.current;
    if (!v || !ready) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cancelled = false;
    const sync = () => {
      if (document.hidden || !visible) { pauseForSystem(v); return; }
      if (!autoplay || motion.matches || manualPause.current || v.ended) return;
      if (v.paused) {
        // Automatic starts are always muted, even after a previous manual unmute.
        v.muted = true; setMuted(true);
        void v.play().then(() => { if (!cancelled) setBlocked(false); }).catch(() => { if (!cancelled) setBlocked(true); });
      }
    };
    sync(); document.addEventListener('visibilitychange',sync); motion.addEventListener('change',sync);
    return () => { cancelled = true; document.removeEventListener('visibilitychange',sync); motion.removeEventListener('change',sync); };
  },[src,ready,visible,autoplay]);
  function retry() { setWanted(true); setAttempt(n=>n+1); }
  return <div ref={marker} className="ccgf-video" aria-busy={wanted&&!error&&!ready}>
    {error ? <div className="ccgf-media-state" role="alert"><span>{error}</span><button type="button" onClick={retry}>Thử lại</button></div>
      :src ? <>
        <video ref={player} src={src} poster={poster||undefined} controls={ready} playsInline muted={muted} preload="auto"
          onLoadedData={e=>loaded(e.currentTarget)} onCanPlay={e=>loaded(e.currentTarget)} onSeeked={e=>seeked(e.currentTarget)}
          onVolumeChange={e=>setMuted(e.currentTarget.muted)}
          onPlay={e=>{ const v=e.currentTarget; if(document.hidden){pauseForSystem(v);return;} manualPause.current=false;setBlocked(false);if(active&&active.element!==v)active.pause();active={element:v,pause:()=>pauseForSystem(v)}; }}
          onPause={e=>{if(active?.element===e.currentTarget)active=null;if(systemPause.current)systemPause.current=false;else if(phase.current==='ready'&&!e.currentTarget.ended)manualPause.current=true;}}
          onError={()=>{if(src)URL.revokeObjectURL(src);setError('Không thể phát video.');setSrc('');setReady(false);}}/>
        {!ready&&<span className="ccgf-video-loading" role="status">Đang chuẩn bị video…</span>}
        {ready&&blocked&&<button className="ccgf-play-fallback" type="button" onClick={()=>{const v=player.current;if(v){manualPause.current=false;void v.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true));}}}>Phát video</button>}
      </>:<div className="ccgf-media-skeleton" aria-label={wanted?'Đang tải video':'Video'}>{wanted?<span role="status">Đang tải video…</span>:<button type="button" onClick={()=>setWanted(true)}>Xem video</button>}</div>}
  </div>;
}
