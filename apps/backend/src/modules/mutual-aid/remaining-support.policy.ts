type SourceItem = {
  itemId:string;
  needed:string;
  received:string;
  reserved:string;
};

type PledgeLine = {
  itemId:string;
  quantity:string;
};

function millis(value:string):bigint {

  if(!/^(0|[1-9][0-9]{0,8})(?:\.[0-9]{1,3})?$/.test(value)){
    throw new Error("INVALID_QUANTITY");
  }

  const [whole="0",fraction=""]=value.split(".");

  return BigInt(whole)*1000n+
    BigInt(fraction.padEnd(3,"0"));
}

function decimal(value:bigint):string {

  return String(value/1000n)+"."+
    String(value%1000n).padStart(3,"0");
}

export function remainingWholeSupport(
  items:readonly SourceItem[]
):PledgeLine[]|null {

  if(!items.length||items.length>50)
    return null;

  const ids=new Set<string>();
  const result:PledgeLine[]=[];

  try {

    for(const item of items){

      if(
        !/^[1-9][0-9]{0,19}$/.test(item.itemId)||
        BigInt(item.itemId)>18446744073709551615n||
        ids.has(item.itemId)
      )return null;

      ids.add(item.itemId);

      const needed=millis(item.needed);
      const received=millis(item.received);
      const reserved=millis(item.reserved);

      if(
        needed<=0n||
        received>needed||
        reserved!==0n
      )return null;

      const remaining=needed-received;

      if(remaining===0n)continue;

      result.push({
        itemId:item.itemId,
        quantity:decimal(remaining)
      });
    }

    return result.length?result:null;

  }catch{

    return null;
  }
}

export function matchesRemainingSupport(
  items:readonly SourceItem[],
  lines:readonly PledgeLine[]
):boolean {

  const expected=remainingWholeSupport(items);

  if(!expected||expected.length!==lines.length)
    return false;

  const ids=new Set<string>();

  try {

    for(const line of lines){

      if(ids.has(line.itemId))return false;

      ids.add(line.itemId);

      const item=expected.find(
        x=>x.itemId===line.itemId
      );

      if(
        !item||
        millis(item.quantity)!==millis(line.quantity)
      )return false;
    }

    return true;

  }catch{

    return false;
  }
}

type ActiveLine = {
  itemId:string;
  agreed:string;
  received:string;
  remaining:string;
};

export function matchesActiveWholeSupport(
  items:readonly SourceItem[],
  lines:readonly ActiveLine[]
):boolean {

  if(
    !items.length||
    items.length>50||
    !lines.length||
    lines.length>items.length
  )return false;

  try{

    const map=new Map(
      lines.map(line=>[line.itemId,line])
    );

    if(map.size!==lines.length)return false;

    const seen=new Set<string>();

    for(const item of items){

      if(seen.has(item.itemId))return false;

      seen.add(item.itemId);

      const total=millis(item.needed);
      const held=millis(item.reserved);
      const received=millis(item.received);

      if(
        total<=0n||
        held+received!==total
      )return false;

      const line=map.get(item.itemId);

      // Items completed before this agreement.
      if(!line){

        if(held!==0n||received!==total)
          return false;

        continue;
      }

      const agreed=millis(line.agreed);
      const delivered=millis(line.received);
      const remaining=millis(line.remaining);

      if(
        agreed<=0n||
        agreed!==delivered+remaining||
        held!==remaining||
        delivered>received||
        agreed>total
      )return false;
    }

    return lines.every(
      line=>seen.has(line.itemId)
    );

  }catch{

    return false;

  }
}