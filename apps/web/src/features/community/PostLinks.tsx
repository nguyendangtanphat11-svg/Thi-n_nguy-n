import { useState } from 'react';

export function safeWebUrl(value:string): URL|null {
  if(value.length>2048||/[\s\u0000-\u001f\u007f]/u.test(value))return null;
  try {const u=new URL(value);return (u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password?u:null;}catch{return null;}
}
export function youtubeId(url:URL):string|null {
  const host=url.hostname.toLowerCase();
  if(url.protocol!=='https:'||url.port)return null;
  let id:string|null=null;
  if(host==='youtu.be')id=url.pathname.slice(1);
  else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host)){
    if(url.pathname==='/watch')id=url.searchParams.get('v');
    else id=/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1]??null;
  }
  return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
}
function parts(text:string){
  const result:{text:string;url:URL|null}[]=[];
  let last=0;
  for(const m of text.matchAll(/https?:\/\/[^\s<>"']+/giu)){
    const start=m.index??0;
    if(start>last)result.push({text:text.slice(last,start),url:null});
    const raw=m[0], trimmed=raw.replace(/[.,!?;:]+$/u,'');
    const url=safeWebUrl(trimmed);
    result.push({text:trimmed,url});
    if(raw.length>trimmed.length)result.push({text:raw.slice(trimmed.length),url:null});
    last=start+raw.length;
  }
  if(last<text.length)result.push({text:text.slice(last),url:null});
  return result;
}

// QA-FEED-002

function YouTubePlayer({id}:{id:string}){

  const [playing,setPlaying]=useState(false);
  const [failed,setFailed]=useState(false);

  const thumbnail=
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  return <div className="cc-video-preview">

    {playing?

      <iframe
        title="Video YouTube"
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin"
        loading="lazy"
      />

    :

      <button
        type="button"
        className="cc-video-play"
        aria-label="Phát video YouTube"
        onClick={()=>setPlaying(true)}
        style={{
          position:'relative',
          display:'block',
          width:'100%',
          aspectRatio:'16 / 9',
          padding:0,
          overflow:'hidden',
          background:'#16372f',
          border:0,
          borderRadius:8,
          cursor:'pointer'
        }}
      >

        {!failed&&
          <img
            src={thumbnail}
            alt="Ảnh xem trước video YouTube"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={()=>setFailed(true)}
            style={{
              display:'block',
              width:'100%',
              height:'100%',
              position:'absolute',
              inset:0,
              objectFit:'cover'
            }}
          />
        }

        <div style={{
          position:'absolute',
          inset:0,
          background:'linear-gradient(transparent 55%,rgba(0,0,0,.55))',
          display:'grid',
          placeItems:'center'
        }}>

          <span
            aria-hidden="true"
            style={{
              display:'grid',
              placeItems:'center',
              width:68,
              height:48,
              background:'#e62117',
              color:'#fff',
              borderRadius:14,
              fontSize:24,
              boxShadow:'0 4px 16px #0004'
            }}
          >
            ▶
          </span>

        </div>

        <small style={{
          position:'absolute',
          bottom:12,
          left:12,
          color:'#fff',
          fontWeight:600,
          textShadow:'0 1px 4px #000'
        }}>
          {failed?'Phát video YouTube':'YouTube'}
        </small>

      </button>

    }

    <a
      href={`https://www.youtube.com/watch?v=${id}`}
      target="_blank"
      rel="noopener noreferrer ugc nofollow"
    >
      Xem trên YouTube ↗
    </a>

  </div>;

}

export function PostLinks({text,video=false}:{text:string;video?:boolean}){
  const segments=parts(text);
  const ids=video?[...new Set(segments.flatMap(p=>{const id=p.url?youtubeId(p.url):null;return id?[id]:[];}))].slice(0,2):[];
  return <><p className="ccw-post-content cc-link-text">{segments.map((p,i)=>p.url?<a key={i} href={p.url.href} target="_blank" rel="noopener noreferrer ugc nofollow">{p.text}</a>:<span key={i}>{p.text}</span>)}</p>{ids.map(id=><YouTubePlayer key={id} id={id}/>)}</>;
}
