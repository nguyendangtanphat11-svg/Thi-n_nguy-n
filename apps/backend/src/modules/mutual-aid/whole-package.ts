import type {Prisma} from '../../generated/prisma/client.js';

type PackageKind='SUPPORT_REQUEST'|'RESOURCE';
const marker='AID_WHOLE_PACKAGE';

export async function markWholePackage(tx:Prisma.TransactionClient,kind:PackageKind,id:bigint,actorId:bigint){
 if(process.env.MUTUAL_AID_WHOLE_PACKAGE_ENABLED!=='true')return;
 await tx.audit_logs.create({data:{actor_id:actorId,entity_type:kind,entity_id:id,action:marker},select:{id:true}});
}
export async function wholePackageIds(db:Prisma.TransactionClient,kind:PackageKind,ids:bigint[]){
 if(!ids.length)return new Set<bigint>();

 const legacy=kind==='SUPPORT_REQUEST'

  ?await db.support_requests.findMany({
    where:{
      id:{in:ids},
      workflow_version:1
    },
    select:{id:true}
  })

  :await db.donation_resources.findMany({
    where:{
      id:{in:ids},
      workflow_version:1
    },
    select:{id:true}
  });

 ids=legacy.map(row=>row.id);

 if(!ids.length)return new Set<bigint>();

 const rows=await db.audit_logs.findMany({where:{entity_type:kind,entity_id:{in:ids},action:marker},select:{entity_id:true}});
 return new Set(rows.flatMap(row=>row.entity_id===null?[]:[row.entity_id]));
}
export async function isWholePackage(db:Prisma.TransactionClient,kind:PackageKind,id:bigint){
 return (await wholePackageIds(db,kind,[id])).has(id);
}
