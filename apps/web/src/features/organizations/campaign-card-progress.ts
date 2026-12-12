export type CardProgressKind='FUNDRAISING'|'VOLUNTEER';
export type CardProgress={current:string;target:string;percent:number;overTarget:boolean};

export function parseCardProgress(value:unknown,campaignId:string,kind:CardProgressKind):CardProgress|null {
  if(!value||typeof value!=='object')return null;
  const v=value as Record<string,unknown>;
  if(v.campaignId!==campaignId||v.simulation!==true)return null;
  let current:bigint,target:bigint;
  if(kind==='FUNDRAISING'){
    if(typeof v.totalAmount!=='string'||!/^[0-9]{1,30}$/.test(v.totalAmount)||
       typeof v.targetAmount!=='string'||!/^[1-9][0-9]{0,17}$/.test(v.targetAmount)||v.saved!==false)return null;
    current=BigInt(v.totalAmount);target=BigInt(v.targetAmount);
  }else{
    if(typeof v.registeredCount!=='number'||!Number.isSafeInteger(v.registeredCount)||v.registeredCount<0||
       typeof v.targetVolunteers!=='number'||!Number.isSafeInteger(v.targetVolunteers)||v.targetVolunteers<=0||typeof v.registered!=='boolean')return null;
    current=BigInt(v.registeredCount);target=BigInt(v.targetVolunteers);
  }
  const percent=Number(current>=target?1000n:current*1000n/target)/10;
  const suffix=kind==='FUNDRAISING'?' đ':' người';
  return {current:current.toLocaleString('vi-VN')+suffix,target:target.toLocaleString('vi-VN')+suffix,percent,overTarget:current>target};
}
