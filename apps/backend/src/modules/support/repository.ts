import type {Prisma} from '../../generated/prisma/client.js';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {requireCommunityActionSession,requireCommunityActionIdentity} from '../community/community-action-session.repository.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import type {CommunityActor} from '../community/community.types.js';

export const supportDb=getPrismaClient;
export const requestSelect={id:true,workflow_version:true,created_at:true,requester_id:true,title:true,description:true,category_id:true,area_id:true,status:true,priority:true} as const;
export async function getRequest(db:Prisma.TransactionClient,id:bigint) {
  const row=await db.support_requests.findUnique({where:{id},select:requestSelect});
  if(!row)throw new CommunityError('NOT_FOUND');
  return row;
}
export async function writeSupport<T>(actor:CommunityActor, run:(tx:Prisma.TransactionClient,identity:ReturnType<typeof requireCommunityActionIdentity>)=>Promise<T>) {
  try {
    return await supportDb().$transaction(async tx=>{
      const fresh=await requireCommunityActionSession(tx,actor);
      return run(tx,requireCommunityActionIdentity(fresh));
    },{isolationLevel:'Serializable'});
  } catch(error){throw mapInteractionDatabaseError(error);}
}
export async function audit(tx:Prisma.TransactionClient,actor:bigint,id:bigint,action:string,type='SUPPORT_REQUEST') {
  await tx.audit_logs.create({data:{actor_id:actor,entity_id:id,entity_type:type,action:'SUPPORT_'+action},select:{id:true}});
}


// PROD-02.9A
export async function readSupport<T>(
  actor: CommunityActor,
  run: (
    tx: Prisma.TransactionClient,
    identity: ReturnType<typeof requireCommunityActionIdentity>
  ) => Promise<T>
): Promise<T> {

  if (process.env.NODE_ENV !== "production") {
    return writeSupport(actor, run);
  }

  try {

    return await supportDb().$transaction(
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
export async function writeSupportPublication<T>(
  actor: CommunityActor,
  run: (
    tx: Prisma.TransactionClient,
    identity: ReturnType<typeof requireCommunityActionIdentity>
  ) => Promise<T>
): Promise<T> {

  if (process.env.NODE_ENV !== "production") {
    return writeSupport(actor, run);
  }

  function requireEnabled() {

    if (
      process.env.SUPPORT_MANAGEMENT_ENABLED !== "true" ||
      process.env.SUPPORT_DIRECT_PUBLISH_ENABLED !== "true" ||
      process.env.PROD_SUPPORT_PUBLICATION_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
  }

  requireEnabled();

  try {

    return await supportDb().$transaction(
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
export async function writeSupportRegistration<T>(
  actor: CommunityActor,
  work: (
    tx: Prisma.TransactionClient,
    identity: ReturnType<typeof requireCommunityActionIdentity>
  ) => Promise<T>
): Promise<T> {

  if (process.env.NODE_ENV !== "production") {
    return writeSupport(actor, work);
  }

  function requireEnabled() {

    if (
      process.env.PROD_AID_REGISTRATION_ENABLED !== "true" ||
      process.env.SUPPORT_MANAGEMENT_ENABLED !== "true"
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }
  }

  requireEnabled();

  try {

    return await supportDb().$transaction(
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
