import type {Prisma}
  from "../../generated/prisma/client.js";

import {hashAgreementTerms}
  from "./aid-agreement.repository.js";

import {replayCompletionLedger}
  from "./aid-completion.ledger.js";

type Tx = Prisma.TransactionClient;

type Kind = "SUPPORT" | "RESOURCE";

type OriginalLine = {
  itemId:string;
  quantity:string;
};

type Seed = {
  id:bigint;
  sourceId:bigint;
  ownerId:bigint;
  applicantId:bigint;
  status:string;
  legacy:boolean;
  lines:OriginalLine[];
  registrationQuantity?:string;
  parentQuantity?:string;
};

type ProgressLine = {
  itemId:string;
  name:string;
  unit:string;
  agreed:string;
  received:string;
  remaining:string;
};

type ProgressState =
  | "AGREED"
  | "WAITING_REPORT"
  | "DISPUTED"
  | "PARTIAL_RECEIVED"
  | "COMPLETED"
  | "CANCELLED";

export type ActivityProgress =
  | {
      state:"UNKNOWN";
    }
  | {
      state:ProgressState;
      title:string;
      wholePackage:boolean;
      items:ProgressLine[];
      totalRounds:number;
      appliedRounds:number;
    };

function invalid():never {
  throw new Error("INVALID_ACTIVITY_PROGRESS");
}

// ==========================================
// PERSONAL SUPPORT REGISTRATIONS
// ==========================================

async function supportSeeds(
  tx:Tx,
  ids:bigint[],
  actorId:bigint
):Promise<Seed[]>{

  const rows=await tx.support_pledges.findMany({
    where:{
      id:{in:ids},
      organization_id:null,

      status:{
        in:["APPROVED","COMPLETED","CANCELLED"]
      },

      OR:[
        {pledger_id:actorId},
        {
          support_requests:{
            requester_id:actorId
          }
        }
      ]
    },

    select:{
      id:true,
      status:true,
      pledger_id:true,
      support_request_id:true,

      support_requests:{
        select:{
          requester_id:true
        }
      },

      support_pledge_items:{
        take:51,
        select:{
          request_item_id:true,
          quantity_pledged:true
        }
      },

      resource_handovers:{
        where:{
          status:{not:"CANCELLED"}
        },
        take:1,
        select:{id:true}
      }
    }
  });

  return rows.map(row=>({
    id:row.id,
    sourceId:row.support_request_id,
    ownerId:row.support_requests.requester_id,
    applicantId:row.pledger_id,
    status:row.status,
    legacy:row.resource_handovers.length>0,

    lines:row.support_pledge_items.map(line=>({
      itemId:String(line.request_item_id),
      quantity:line.quantity_pledged.toFixed(3)
    }))
  }));
}

// ==========================================
// PERSONAL RESOURCE REGISTRATIONS
// ==========================================

async function resourceSeeds(
  tx:Tx,
  ids:bigint[],
  actorId:bigint
):Promise<Seed[]>{

  const rows=await tx.resource_requests.findMany({
    where:{
      id:{in:ids},

      status:{
        in:["APPROVED","COMPLETED","CANCELLED"]
      },

      donation_resources:{
        organization_id:null,
        sponsor_id:null
      },

      OR:[
        {requester_id:actorId},
        {
          donation_resources:{
            donor_id:actorId
          }
        }
      ]
    },

    select:{
      id:true,
      status:true,
      resource_id:true,
      requester_id:true,
      quantity:true,

      donation_resources:{
        select:{
          donor_id:true,
          quantity_total:true,

          resource_package_items:{
            take:51,
            select:{
              id:true,
              quantity:true
            }
          }
        }
      },

      resource_handovers:{
        where:{
          status:{not:"CANCELLED"}
        },
        take:1,
        select:{id:true}
      }
    }
  });

  return rows.map(row=>({
    id:row.id,
    sourceId:row.resource_id,
    ownerId:row.donation_resources.donor_id,
    applicantId:row.requester_id,
    status:row.status,
    legacy:row.resource_handovers.length>0,

    registrationQuantity:row.quantity.toFixed(3),

    parentQuantity:
      row.donation_resources.quantity_total.toFixed(3),

    lines:row.donation_resources.resource_package_items
      .map(line=>({
        itemId:String(line.id),
        quantity:line.quantity.toFixed(3)
      }))
  }));
}

// ==========================================
// READ VERIFIED COMPLETION PROGRESS
// ==========================================

export async function readActivityProgress(
  tx:Tx,
  kind:Kind,
  registrationIds:readonly bigint[],
  actorId:bigint
):Promise<Map<bigint,ActivityProgress>>{

  const result=new Map<bigint,ActivityProgress>();

  const ids=[...new Set(registrationIds)];

  if(!ids.length)return result;

  if(ids.length>1000){
    return new Map(ids.map(id=>[
      id,{state:"UNKNOWN"} as const
    ]));
  }

  const seeds=kind==="SUPPORT"
    ?await supportSeeds(tx,ids,actorId)
    :await resourceSeeds(tx,ids,actorId);

  if(!seeds.length)return result;

  const seedIds=seeds.map(seed=>seed.id);

  const agreements=await tx.aid_agreements.findMany({
    where:{
      status:"AGREED",

      ...(kind==="SUPPORT"
        ?{
          support_pledge_id:{in:seedIds},
          resource_request_id:null
        }
        :{
          resource_request_id:{in:seedIds},
          support_pledge_id:null
        }),

      OR:[
        {owner_id:actorId},
        {applicant_id:actorId}
      ]
    },

    take:1001
  });

  if(agreements.length>1000){
    return new Map(seedIds.map(id=>[
      id,{state:"UNKNOWN"} as const
    ]));
  }

  if(!agreements.length)return result;

  const rounds=await tx.aid_completion_rounds.findMany({
    where:{
      agreement_id:{
        in:agreements.map(row=>row.id)
      }
    },

    orderBy:[
      {agreement_id:"asc"},
      {round_no:"asc"}
    ],

    take:10001
  });

  if(rounds.length>10000){
    return new Map(seedIds.map(id=>[
      id,{state:"UNKNOWN"} as const
    ]));
  }

  const grouped=new Map<bigint,typeof rounds>();

  for(const row of rounds){
    const list=grouped.get(row.agreement_id)??[];
    list.push(row);
    grouped.set(row.agreement_id,list);
  }

  for(const agreement of agreements){

    const registrationId=kind==="SUPPORT"
      ?agreement.support_pledge_id
      :agreement.resource_request_id;

    if(registrationId===null)continue;

    const seed=seeds.find(
      item=>item.id===registrationId
    );

    if(!seed)continue;

    if(result.has(registrationId)){
      result.set(registrationId,{state:"UNKNOWN"});
      continue;
    }

    try{

      // Verify participant and immutable terms.

      if(
        seed.legacy ||
        seed.ownerId===seed.applicantId ||
        seed.ownerId!==agreement.owner_id ||
        seed.applicantId!==agreement.applicant_id ||
        agreement.owner_confirmed_at===null ||
        agreement.applicant_confirmed_at===null ||
        agreement.agreed_at===null
      )invalid();

      const terms=agreement.terms_snapshot;

      if(
        !terms ||
        typeof terms!=="object" ||
        Array.isArray(terms) ||
        hashAgreementTerms(terms)!==agreement.terms_hash ||
        terms.schemaVersion!==1 ||
        terms.kind!==kind ||
        terms.registrationId!==String(seed.id) ||
        terms.sourceId!==String(seed.sourceId) ||
        terms.conversationId!==String(agreement.conversation_id) ||
        typeof terms.title!=="string" ||
        typeof terms.wholePackage!=="boolean" ||
        !Array.isArray(terms.items)
      )invalid();

      const wholePackage=terms.wholePackage;

      const mode=kind==="RESOURCE" && wholePackage
        ?"WHOLE_PACKAGE"
        :"ITEM_LINES";

      const history=grouped.get(agreement.id)??[];

      const ledger=replayCompletionLedger(
        terms.items,
        mode,
        agreement.terms_hash,
        history
      );

      if(kind==="SUPPORT" || mode==="WHOLE_PACKAGE"){

        if(
          !seed.lines.length ||
          seed.lines.length>50 ||
          seed.lines.length!==ledger.items.length ||

          seed.lines.some(line=>
            !ledger.items.some(item=>
              item.itemId===line.itemId &&
              item.agreed===line.quantity
            )
          )
        )invalid();

      }else{

        const line=ledger.items[0];

        if(
          ledger.items.length!==1 ||
          !line ||
          line.agreed!==seed.registrationQuantity ||
          seed.lines.length>1 ||

          !(
            line.itemId===String(seed.sourceId) ||
            seed.lines.some(
              item=>item.itemId===line.itemId
            )
          )
        )invalid();
      }

      if(mode==="WHOLE_PACKAGE" && (
        terms.registrationQuantity!==seed.registrationQuantity ||
        seed.registrationQuantity!==seed.parentQuantity
      ))invalid();

      // Registration and ledger must be consistent.

      if(
        (seed.status==="COMPLETED"&&!ledger.completed) ||
        (seed.status!=="COMPLETED"&&ledger.completed) ||

        (
          seed.status!=="APPROVED" &&
          ledger.activeRound!==null
        )
      )invalid();

      const metadata=terms.items as unknown[];

      const items:ProgressLine[]=ledger.items.map(line=>{

        const item=metadata.find(value=>
          !!value &&
          typeof value==="object" &&
          !Array.isArray(value) &&
          "itemId" in value &&
          value.itemId===line.itemId
        );

        if(
          !item ||
          typeof item!=="object" ||
          !("name" in item) ||
          !("unit" in item) ||
          typeof item.name!=="string" ||
          typeof item.unit!=="string"
        )invalid();

        return {
          itemId:line.itemId,
          name:item.name,
          unit:item.unit,
          agreed:line.agreed,
          received:line.received,
          remaining:line.remaining
        };
      });

      const active=history.find(
        row=>row.round_no===ledger.activeRound
      );

      const state:ProgressState=
        seed.status==="CANCELLED"
          ?"CANCELLED"
          :ledger.completed
            ?"COMPLETED"
            :active?.status==="DISPUTED"
              ?"DISPUTED"
              :active?.status==="WAITING"
                ?"WAITING_REPORT"
                :ledger.appliedRounds>0
                  ?"PARTIAL_RECEIVED"
                  :"AGREED";

      // No raw reports, peer identity or contact data.

      result.set(registrationId,{
        state,
        title:terms.title,
        wholePackage,
        items,
        totalRounds:history.length,
        appliedRounds:ledger.appliedRounds
      });

    }catch{

      result.set(registrationId,{
        state:"UNKNOWN"
      });
    }
  }

  return result;
}