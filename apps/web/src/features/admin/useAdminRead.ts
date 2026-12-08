import { useEffect, useState } from 'react';
import { request } from '../community/workspace-api';
import { getApiErrorMessage } from '../../services/api-error';

export function useAdminRead<T>(scope:string, path:string, parse:(value:unknown)=>T) {
  const [revision,setRevision] = useState(0);
  const key = JSON.stringify([scope,path,revision]);
  const [response,setResponse] = useState<{key:string;data?:T;error?:string}>();
  useEffect(()=>{
    const controller = new AbortController();
    void request(path,scope,'GET',undefined,controller.signal).then(value=>{
      if (!controller.signal.aborted) setResponse({key,data:parse(value)});
    }).catch(e=>{if (!controller.signal.aborted) setResponse({key,error:getApiErrorMessage(e)});});
    return ()=>controller.abort();
  },[scope,path,key,parse]);
  return {data:response?.key===key?response.data:undefined,error:response?.key===key?response.error:undefined,retry:()=>setRevision(v=>v+1)};
}
