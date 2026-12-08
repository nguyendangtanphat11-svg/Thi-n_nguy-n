import {useEffect,useRef,useState} from 'react';
import {loadPostVideo,type SessionScope} from './workspace-api';
import {getApiErrorMessage} from '../../services/api-error';
import './feed-refresh.css';
let activeVideo:HTMLVideoElement|null=null;
export function PostVideo(props:{scope:SessionScope;postId:string;mediaId:string;admin?:boolean;autoplay?:boolean}){
 return <Video key={JSON.stringify([props.scope,props.postId,props.mediaId,props.admin,props.autoplay])} {...props}/>;
}
function Video({scope,postId,mediaId,admin=false,autoplay=true}:{scope:SessionScope;postId:string;mediaId:string;admin?:boolean;autoplay?:boolean}){
 const marker=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null);
 const [wanted,setWanted]=useState(false),[src,setSrc]=useState(''),[error,setError]=useState(''),[visible,setVisible]=useState(false),[ready,setReady]=useState(false),[poster,setPoster]=useState(''),[attempt,setAttempt]=useState(0);
 const manual=useRef(false),automaticPause=useRef(false),initialized=useRef(false);
 useEffect(()=>{const el=marker.current;if(!el||admin)return;if(typeof IntersectionObserver==='undefined')return;
 const observer=new IntersectionObserver(([entry])=>{if(!entry)return;setVisible(entry.isIntersecting&&entry.intersectionRatio>=0.6);if(entry.isIntersecting)setWanted(true);},{threshold:[0,0.6]});observer.observe(el);return()=>observer.disconnect();},[admin]);
 useEffect(()=>{if(!wanted)return;const a=new AbortController();let url='';setError('');setSrc('');setReady(false);setPoster('');initialized.current=false;manual.current=false;
 void loadPostVideo(scope,postId,mediaId,admin,a.signal).then(blob=>{if(a.signal.aborted)return;url=URL.createObjectURL(blob);setSrc(url);}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));});return()=>{a.abort();if(url)URL.revokeObjectURL(url);};},[scope,postId,mediaId,admin,wanted,attempt]);
 useEffect(()=>{const v=video.current;if(!v||!ready)return;
 const sync=()=>{if(!admin&&autoplay&&visible&&!document.hidden&&!manual.current&&!v.ended&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){void v.play().catch(()=>{});}else if(!admin&&autoplay&&!v.paused){automaticPause.current=true;v.pause();}};
 sync();document.addEventListener('visibilitychange',sync);return()=>document.removeEventListener('visibilitychange',sync);},[ready,visible,admin,src,autoplay]);
 useEffect(()=>{const v=video.current;return()=>{if(activeVideo===v)activeVideo=null;};},[src]);
 function capture(v:HTMLVideoElement){if(initialized.current)return;initialized.current=true;try{const c=document.createElement('canvas');c.width=Math.min(v.videoWidth,640);c.height=Math.round(c.width*v.videoHeight/v.videoWidth);c.getContext('2d')?.drawImage(v,0,0,c.width,c.height);if(c.width&&c.height)setPoster(c.toDataURL('image/jpeg',0.8));}catch{/* native frame remains available */}if(v.currentTime>0){v.currentTime=0;}else setReady(true);}
 return <div ref={marker} className="cc-video-preview cc-native-video" aria-busy={wanted&&!src&&!error}>
 {src?<video ref={video} src={src} poster={poster||undefined} controls muted={!admin} playsInline preload="metadata" onLoadedData={e=>{const v=e.currentTarget;if(initialized.current)return;if(Number.isFinite(v.duration)&&v.duration>0.2){v.currentTime=Math.min(1,v.duration/2);}else capture(v);}} onSeeked={e=>{if(initialized.current)setReady(true);else capture(e.currentTarget);}} onPlay={e=>{const v=e.currentTarget;manual.current=false;if(activeVideo&&activeVideo!==v)activeVideo.pause();activeVideo=v;}} onPause={e=>{if(activeVideo===e.currentTarget)activeVideo=null;if(automaticPause.current)automaticPause.current=false;else manual.current=true;}} onError={()=>{setError('Không thể phát video.');setSrc('');}}/>:error?<div className="cc-video-placeholder"><p role="alert">{error}</p><button type="button" onClick={()=>setAttempt(n=>n+1)}>Thử lại</button></div>:<div className="cc-video-placeholder"><button type="button" onClick={()=>setWanted(true)} disabled={wanted}>{wanted?'Đang tải video…':'Phát video'}</button></div>}
 </div>;
}
