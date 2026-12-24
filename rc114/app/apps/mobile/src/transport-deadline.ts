// Bound the complete JSON response, not just response headers. No automatic retries.
export type JsonReply={ok:boolean;status:number;json():Promise<any>};
export type JsonTransport=(input:RequestInfo|URL,init?:RequestInit)=>Promise<JsonReply>;
export function boundedJsonTransport(fetcher:typeof fetch,timeoutMs=8000):JsonTransport{
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1)throw Error('INVALID_REQUEST_TIMEOUT');
 return async(input,init)=>{
  const controller=new AbortController();const upstream=init?.signal;
  let timer:ReturnType<typeof setTimeout>|undefined;let cancel:()=>void=()=>{};
  const deadline=new Promise<never>((_,reject)=>{
   cancel=()=>{reject(Error('REQUEST_CANCELLED'));controller.abort();};
   timer=setTimeout(()=>{reject(Error('REQUEST_TIMEOUT'));controller.abort();},timeoutMs);
   if(upstream?.aborted)cancel();else upstream?.addEventListener('abort',cancel,{once:true});
  });
  try{
   return await Promise.race([deadline,(async()=>{
    if(controller.signal.aborted)throw Error('REQUEST_CANCELLED');
    const r=await fetcher(input,{...init,signal:controller.signal});
    // Authorization failures must clear cached data even if the error body is invalid or stalled.
    if(r.status===401||r.status===403){controller.abort();return {ok:false,status:r.status,json:async()=>({code:'ACCESS_DENIED'})};}
    const data=await r.json();return {ok:r.ok,status:r.status,json:async()=>data};
   })()]);
  }finally{if(timer!==undefined)clearTimeout(timer);upstream?.removeEventListener('abort',cancel);}
 };
}
