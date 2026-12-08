/** Merge without mutating inputs; React can invoke updater functions more than once. */
export function mergeChatMessages<T extends {id:string}>(existing: readonly T[], incoming: readonly T[]): T[] {
 const byId=new Map<string,T>();
 for(const message of existing)byId.set(message.id,message);
 for(const message of incoming)byId.set(message.id,message);
 return [...byId.values()].sort((a,b)=>{const x=BigInt(a.id),y=BigInt(b.id);return x<y?-1:x>y?1:0;});
}
