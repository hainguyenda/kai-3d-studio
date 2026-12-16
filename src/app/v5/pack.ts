// Store already-compressed media without recompressing. Scan one slice at a time.
const table=Array.from({length:256},(_,n)=>{
 let v=n
 for(let j=0;j<8;j++)v=v&1?0xedb88320^(v>>>1):v>>>1
 return v>>>0
})
async function crc(file:Blob){
 let n=-1
 for(let i=0;i<file.size;i+=1048576){
  const chunk=new Uint8Array(await file.slice(i,i+1048576).arrayBuffer())
  for(const byte of chunk)n=table[(n^byte)&255]^(n>>>8)
 }
 return (n^-1)>>>0
}
export type Files=Record<string,Blob>
export async function zip(files:Files){
 const bodies:BlobPart[]=[],headers:BlobPart[]=[]
 let offset=0,size=0
 const names=Object.keys(files)
 if(!names.length||names.length>65535)throw Error('Số tệp không hợp lệ.')
 for(const path of names){
  const b=files[path],name=new TextEncoder().encode(path)
  if(offset+b.size+size+name.length*2+98>=4294967295)throw Error('Lô vượt 4 GB. Hãy tải ZIP từng tập.')
  const sum=await crc(b)
  const local=new DataView(new ArrayBuffer(30)),central=new DataView(new ArrayBuffer(46))
  local.setUint32(0,0x04034b50,true);central.setUint32(0,0x02014b50,true)
  central.setUint16(4,20,true);central.setUint32(42,offset,true)
  for(const h of [local,central]){
   const s=h===local?4:6
   h.setUint16(s,20,true);h.setUint16(s+2,2048,true);h.setUint16(s+8,0x5c21,true)
   h.setUint32(s+10,sum,true);h.setUint32(s+14,b.size,true);h.setUint32(s+18,b.size,true)
   h.setUint16(s+22,name.length,true)
  }
  bodies.push(local.buffer,name,b);headers.push(central.buffer,name)
  offset+=30+name.length+b.size;size+=46+name.length
 }
 const end=new DataView(new ArrayBuffer(22))
 end.setUint32(0,0x06054b50,true);end.setUint16(8,names.length,true);end.setUint16(10,names.length,true)
 end.setUint32(12,size,true);end.setUint32(16,offset,true)
 return new Blob([...bodies,...headers,end.buffer],{type:'application/zip'})
}
export function download(blob:Blob,name:string){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
