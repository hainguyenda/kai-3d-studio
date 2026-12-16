import type {Episode} from '@/lib/types'
import type {Files} from './pack'
export type Item={
 id:string, ep:Episode, source:string, state:'waiting'|'done'|'failed',error?:string,
 stats?:{length:number,bytes:number,format:string,setting:string,score:number,shots:string[]}
}
export type Config={size:number,voice:string,speed:number,speaker:number,credit:string,repair:boolean,sub:boolean}
export type Queue={items:Item[],config:Config}
export function openStore(){
 return new Promise<IDBDatabase>((resolve,reject)=>{
  const r=indexedDB.open('kai.production.v50',1)
  r.onupgradeneeded=()=>{for(const k of ['queue','voice','outputs'])r.result.createObjectStore(k)}
  r.onsuccess=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
 })
}
function read<T>(db:IDBDatabase,name:string,key:IDBValidKey){
 return new Promise<T|undefined>((resolve,reject)=>{
  const r=db.transaction(name).objectStore(name).get(key)
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 })
}
export const restore=(db:IDBDatabase)=>read<Queue>(db,'queue','active')
export const filesFor=(db:IDBDatabase,id:string)=>read<Files>(db,'outputs',id)
export const speechFor=(db:IDBDatabase,key:string)=>read<ArrayBuffer>(db,'voice',key)
function transaction(db:IDBDatabase,names:string[],f:(t:IDBTransaction)=>void){
 return new Promise<void>((ok,fail)=>{
  const t=db.transaction(names,'readwrite')
  t.oncomplete=()=>ok();t.onabort=()=>fail(t.error||Error('Không lưu được trên máy.'))
  try{f(t)}catch(e){t.abort();fail(e)}
 })
}
export const keepSpeech=(db:IDBDatabase,key:string,data:ArrayBuffer)=>transaction(db,['voice'],t=>t.objectStore('voice').put(data,key))
export function commit(db:IDBDatabase,queue:Queue,drop:string[]=[],result?:{id:string,files:Files}){
 return transaction(db,['queue','outputs','voice'],t=>{
  t.objectStore('queue').put(queue,'active')
  for(const id of drop){
   t.objectStore('outputs').delete(id)
   t.objectStore('voice').delete(IDBKeyRange.bound(id+'/',id+'/\uffff'))
  }
  if(result)t.objectStore('outputs').put(result.files,result.id)
 })
}
