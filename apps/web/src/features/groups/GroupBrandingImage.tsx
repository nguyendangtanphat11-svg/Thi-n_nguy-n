import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/ui';
import { groupMediaApi, type GroupMediaSlot } from './group-media-api';
import type { GroupSummary, Membership } from './group.types';
import './group-branding.css';

type Group = GroupSummary & { membership: Membership | null };
// Serialize branding reads so a page of cards does not exhaust the shared
// storage provider's small concurrency budget. No cache of image data.
let queue: Promise<void> = Promise.resolve();
function queuedImage(scope:string, gid:string, slot:GroupMediaSlot, id:string, signal:AbortSignal) {
  const result = queue.then(() => {
    signal.throwIfAborted();
    return groupMediaApi.image(scope, gid, slot, id, signal);
  });
  queue = result.then(() => undefined, () => undefined);
  return result;
}
function ImageBody({scope,gid,slot,id}:{scope:string;gid:string;slot:GroupMediaSlot;id:string}) {
  const element = useRef<HTMLSpanElement>(null);
  const [source,setSource] = useState<string|null>(null);
  useEffect(() => {
    const abort = new AbortController();
    let started = false;
    let observer: IntersectionObserver | undefined;
    function start() {
      if (started || abort.signal.aborted) return;
      started = true;
      observer?.disconnect();
      void queuedImage(scope,gid,slot,id,abort.signal).then(value=>{
        if(!abort.signal.aborted)setSource(value);
      }).catch(()=>{if(!abort.signal.aborted)setSource(null);});
    }
    if (typeof IntersectionObserver !== 'undefined' && element.current) {
      observer = new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))start();});
      observer.observe(element.current);
    } else start();
    return ()=>{abort.abort();observer?.disconnect();};
  },[scope,gid,slot,id]);
  return <span className="ccgb-image" ref={element}>{source?<img src={source} alt="" onError={()=>setSource(null)}/>:<Icon name="groups" size="lg"/>}</span>;
}
export function GroupBrandingImage({scope,group,slot}:{scope:string;group:Group;slot:GroupMediaSlot}) {
  const allowed = group.membership?.status !== 'BANNED' && (group.visibility === 'PUBLIC' || group.membership?.status === 'ACTIVE');
  const id = slot === 'avatar' ? group.avatarMediaId : group.coverMediaId;
  // Remount synchronously on scope/permission/slot changes to discard old bytes.
  if (!allowed || !id) return <Icon name="groups" size="lg"/>;
  return <ImageBody key={JSON.stringify([scope,group.id,slot,id,group.visibility,group.membership?.status,group.membership?.role])} scope={scope} gid={group.id} slot={slot} id={id}/>;
}
