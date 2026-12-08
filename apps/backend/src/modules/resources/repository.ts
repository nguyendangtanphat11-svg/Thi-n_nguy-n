import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {Prisma} from '../../generated/prisma/client.js';
import {requireCommunityActionIdentity,requireCommunityActionSession} from '../community/community-action-session.repository.js';
import type {CommunityActor} from '../community/community.types.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';

export type Identity=ReturnType<typeof requireCommunityActionIdentity>;
export const db=getPrismaClient;
export const personal={organization_id:null,sponsor_id:null} as const;
export const selection={id:true,workflow_version:true,created_at:true,donor_id:true,category_id:true,area_id:true,name:true,description:true,condition_note:true,unit:true,
  quantity_total:true,quantity_reserved:true,quantity_delivered:true,available_until:true,status:true,updated_at:true} as const;
export type ResourceRow=Prisma.donation_resourcesGetPayload<{select:typeof selection}>;
export type ResourceItemDto={id:string;name:string;quantity:string;unit:string};

export async function resourceItemsTableExists(tx:Prisma.TransactionClient){
  const [row]=await tx.$queryRaw<{n:bigint}[]>`
    SELECT COUNT(*) AS n FROM information_schema.tables
    WHERE table_schema=DATABASE() AND table_name='resource_package_items'`;
  return row?.n===1n;
}

export async function itemsForResources(tx:Prisma.TransactionClient,resources:readonly ResourceRow[]){
  const result=new Map<bigint,ResourceItemDto[]>();
  if(!resources.length)return result;
  const rows=await resourceItemsTableExists(tx)?await tx.$queryRaw<{id:bigint;resource_id:bigint;name:string;unit:string;quantity:string}[]>(Prisma.sql`
    SELECT id,resource_id,name,unit,CAST(quantity AS CHAR) AS quantity
    FROM resource_package_items WHERE resource_id IN (${Prisma.join(resources.map(r=>r.id))})
    ORDER BY resource_id,sort_order,id`):[];
  for(const row of rows){
    const list=result.get(row.resource_id)??[];
    list.push({id:String(row.id),name:row.name,quantity:row.quantity,unit:row.unit});
    result.set(row.resource_id,list);
  }
  // Fixture code can still insert directly into donation_resources after migration.
  // Historical live rows are populated by migration 004.
  for(const r of resources)if(!result.has(r.id))result.set(r.id,[{id:String(r.id),name:r.name,
    quantity:r.quantity_total.toFixed(3),unit:r.unit}]);
  return result;
}

export async function transaction<T>(actor:CommunityActor,fn:(tx:Prisma.TransactionClient,user:Identity)=>Promise<T>) {
  try {
    return await db().$transaction(async tx=>{
      const fresh=await requireCommunityActionSession(tx,actor);
      return fn(tx,requireCommunityActionIdentity(fresh));
    },{isolationLevel:'Serializable'});
  }catch(e){throw mapInteractionDatabaseError(e);}
}
export async function resource(tx:Prisma.TransactionClient,id:bigint) {
  const row=await tx.donation_resources.findFirst({where:{id,...personal},select:selection});
  if(!row)throw new CommunityError('NOT_FOUND');
  return row;
}
export async function reviewerAreas(tx:Prisma.TransactionClient,user:Identity) {
  // Existing administrative moderation permission, with explicit live area delegation.
  if(!user.principal.user.roles.includes('ADMIN')||!user.principal.permissions.includes('community.moderate')||
    !user.principal.mfaVerifiedAt)throw new CommunityError('FORBIDDEN');
  const now=new Date();
  return (await tx.area_coordinators.findMany({where:{user_id:user.userId,status:'ACTIVE',starts_at:{lte:now},
    OR:[{expires_at:null},{expires_at:{gt:now}}]},select:{area_id:true}})).map(x=>x.area_id);
}
export async function record(tx:Prisma.TransactionClient,actor:bigint,id:bigint,action:string,registrationId?:bigint,quantityDelta?:string) {
  const details=registrationId===undefined?undefined:{registrationId:String(registrationId)};
  await tx.resource_history.create({data:{resource_id:id,actor_id:actor,action,quantity_delta:quantityDelta,details},select:{id:true}});
  await tx.audit_logs.create({data:{actor_id:actor,entity_type:'RESOURCE',entity_id:id,action:'RESOURCE_'+action,details},select:{id:true}});
}


// PROD-02.9A
export async function readResource<T>(
  actor: CommunityActor,
  run: (
    tx: Prisma.TransactionClient,
    user: Identity
  ) => Promise<T>
): Promise<T> {

  if (process.env.NODE_ENV !== "production") {
    return transaction(actor, run);
  }

  try {

    return await db().$transaction(
      async tx => {

        const fresh =
          await requireCommunityActionSession(tx, actor);

        const result = await run(
          tx,
          requireCommunityActionIdentity(fresh)
        );

        await requireCommunityActionSession(tx, fresh);

        return result;

      },
      { isolationLevel: "ReadCommitted" }
    );

  } catch (error) {

    throw mapInteractionDatabaseError(error);
  }
}


// PROD-02.9B
export async function writeResourcePublication<T>(
  actor: CommunityActor,
  run: (
    tx: Prisma.TransactionClient,
    identity: Identity
  ) => Promise<T>
): Promise<T> {

  if (process.env.NODE_ENV !== "production") {
    return transaction(actor, run);
  }

  function requireEnabled() {

    if (
      process.env.RESOURCE_MANAGEMENT_ENABLED !== "true" ||
      process.env.RESOURCE_DIRECT_PUBLISH_ENABLED !== "true" ||
      process.env.PROD_RESOURCE_READ_ENABLED !== "true" ||
      process.env.PROD_RESOURCE_PUBLICATION_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
  }

  requireEnabled();

  try {

    return await db().$transaction(
      async tx => {

        requireEnabled();

        const fresh =
          await requireCommunityActionSession(tx, actor);

        const identity =
          requireCommunityActionIdentity(fresh);

        if (
          identity.principal.user.roles.includes("ADMIN")
        ) {
          throw new CommunityError("FORBIDDEN");
        }

        const result = await run(tx, identity);

        await requireCommunityActionSession(tx, fresh);

        requireEnabled();

        return result;

      },
      {
        isolationLevel: "ReadCommitted"
      }
    );

  } catch (error) {

    throw mapInteractionDatabaseError(error);
  }
}


// PROD-02.9C
export async function writeResourceRegistration<T>(
  actor: CommunityActor,
  work: (
    tx: Prisma.TransactionClient,
    identity: ReturnType<typeof requireCommunityActionIdentity>
  ) => Promise<T>
): Promise<T> {

  if (process.env.NODE_ENV !== "production") {
    return transaction(actor, work);
  }

  function requireEnabled() {

    if (
      process.env.PROD_AID_REGISTRATION_ENABLED !== "true" ||
      process.env.RESOURCE_MANAGEMENT_ENABLED !== "true"
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }
  }

  requireEnabled();

  try {

    return await db().$transaction(
      async tx => {

        requireEnabled();

        const fresh =
          await requireCommunityActionSession(tx, actor);

        const identity =
          requireCommunityActionIdentity(fresh);

        if (
          identity.principal.user.roles.includes("ADMIN")
        ) {
          throw new CommunityError("FORBIDDEN");
        }

        const result = await work(tx, identity);

        await requireCommunityActionSession(tx, fresh);

        requireEnabled();

        return result;

      },
      {
        isolationLevel: "ReadCommitted",
        timeout: 15000,
        maxWait: 5000,
      }
    );

  } catch (error) {

    throw mapInteractionDatabaseError(error);
  }
}
