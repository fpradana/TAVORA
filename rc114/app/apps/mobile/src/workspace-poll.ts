// Platform-independent foreground polling state machine. All server mutations remain explicit.
export type Snapshot<T,P>={data:T|null;pending:P|null;error:string;notice:string;fresh:boolean;busy:boolean;revision:number;lastUpdated:number|null;failures:number};
export type Scheduler={now:()=>number;schedule:(fn:()=>void,ms:number)=>()=>void};
export const defaultScheduler:Scheduler={now:()=>Date.now(),schedule:(fn,ms)=>{const id=setTimeout(fn,ms);return()=>clearTimeout(id);}};
export const nextDelay=(interval:number,failures:number)=>Math.min(30000,interval*2**Math.min(4,Math.max(0,failures)));
const err=(e:unknown)=>e instanceof Error?e.message:'Gagal terhubung';
const denied=(e:unknown)=>typeof e==='object'&&e!==null&&'status' in e&&(e.status===401||e.status===403);
export class WorkspacePoll<T,P>{
 private state:Snapshot<T,P>={data:null,pending:null,error:'',notice:'',fresh:false,busy:false,revision:0,lastUpdated:null,failures:0};
 private listeners=new Set<()=>void>();private active=false;private epoch=0;private running=false;private cancel:(()=>void)|null=null;private blocked=false;
 private readonly load:()=>Promise<T>;private readonly pending:()=>Promise<P|null>;private readonly commit:(path:string,body:Record<string,unknown>)=>Promise<unknown>;private readonly interval:number;private readonly clock:Scheduler;
 constructor(load:()=>Promise<T>,pending:()=>Promise<P|null>,commit:(path:string,body:Record<string,unknown>)=>Promise<unknown>,interval=0,clock=defaultScheduler){this.load=load;this.pending=pending;this.commit=commit;this.interval=interval;this.clock=clock;}
 get=()=>this.state;
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn);};};
 private set(p:Partial<Snapshot<T,P>>){this.state={...this.state,...p};for(const f of this.listeners)f();}
 private clearTimer(){this.cancel?.();this.cancel=null;}
 private current(e:number){return this.active&&this.epoch===e;}
 private queue(){this.clearTimer();if(this.active&&!this.running&&!this.blocked&&this.interval>0){this.cancel=this.clock.schedule(()=>{this.cancel=null;void this.refresh();},nextDelay(this.interval,this.state.failures));}}
 start(){if(this.active)return;this.active=true;this.epoch++;this.blocked=false;if(!this.running)void this.refresh();}
 stop(){if(!this.active)return;this.active=false;this.epoch++;this.clearTimer();this.set({fresh:false,busy:false,notice:'',revision:this.state.revision+1});}
 private finish(e:number){this.running=false;if(!this.active)return;if(!this.current(e)){void this.refresh();return;}this.set({busy:false});this.queue();}
 refresh=async()=>{if(!this.active||this.running)return;this.clearTimer();this.blocked=false;this.running=true;const e=this.epoch;this.set({busy:true,fresh:false,revision:this.state.revision+1});try{const p=await this.pending();if(!this.current(e))return;this.set({pending:p});const d=await this.load();if(this.current(e))this.set({data:d,error:'',fresh:true,lastUpdated:this.clock.now(),failures:0});}catch(ex){if(this.current(e)){const auth=denied(ex);this.blocked=auth;this.set({error:err(ex),fresh:false,failures:this.state.failures+1,...(auth?{data:null,pending:null,lastUpdated:null,notice:''}: {})});}}finally{this.finish(e);}};
 // A stale render cannot issue a command against a newer snapshot. Never retry a mutation automatically.
 act=(revision:number,path:string,body:Record<string,unknown>):boolean=>{if(!this.active||this.running||!this.state.fresh||this.state.pending||this.state.revision!==revision)return false;this.clearTimer();this.running=true;const e=this.epoch;this.set({busy:true,fresh:false,notice:'',revision:this.state.revision+1});void this.mutate(e,path,body);return true;};
 private async mutate(e:number,path:string,body:Record<string,unknown>){let problem='';try{await this.commit(path,body);if(this.current(e))this.set({notice:'Tindakan berhasil. Memuat data terbaru…',error:''});}catch(ex){problem=err(ex)+' · Periksa recovery sebelum mengirim tindakan baru.';if(this.current(e))this.set({error:problem});}finally{this.running=false;if(this.active){if(this.current(e)){// Always consult the durable journal and server before enabling any further command.
 await this.refresh();if(this.current(e)&&problem)this.set({error:problem+(this.state.error?' · '+this.state.error:'')});if(this.current(e)&&!problem)this.set({notice:'Tindakan berhasil.'});
 }else void this.refresh();}}}
}
