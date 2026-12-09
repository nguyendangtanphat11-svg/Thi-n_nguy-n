
// QA-MA-005.6B

import type {Prisma}
  from '../../generated/prisma/client.js';

import {CommunityError}
  from '../../errors/community.error.js';

type Tx=Prisma.TransactionClient;

type Kind='SUPPORT'|'RESOURCE';

export async function assertLegacyAidV1(

  tx:Tx,

  kind:Kind,

  id:bigint

):Promise<void>{

  const source=kind==='SUPPORT'

    ?await tx.support_requests.findUnique({

      where:{id},

      select:{workflow_version:true}

    })

    :await tx.donation_resources.findUnique({

      where:{id},

      select:{workflow_version:true}

    });

  if(!source||source.workflow_version!==1){

    throw new CommunityError('NOT_FOUND');

  }

}

export function aidV2DevelopmentEnabled(){

  if(

    process.env.NODE_ENV!=='development'||

    process.env.AID_V2_DEVELOPMENT_ENABLED!=='true'

  )return false;

  try{

    const url=new URL(
      process.env.DATABASE_URL??''
    );

    return url.protocol==='mysql:'&&

      ['localhost','127.0.0.1','[::1]']
        .includes(url.hostname)&&

      url.pathname==='/community_connect';

  }catch{

    return false;

  }

}

// FIX-PROD-06.03A
export function aidV2ProductionEnabled() {
  return process.env.NODE_ENV === "production" &&
    process.env.PROD_AID_V2_ENABLED === "true" &&
    process.env.PROD_AID_REGISTRATION_ENABLED === "true" &&
    process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
    process.env.SUPPORT_MANAGEMENT_ENABLED === "true" &&
    process.env.RESOURCE_MANAGEMENT_ENABLED === "true" &&
    process.env.PROD_RESOURCE_READ_ENABLED === "true";
}

export async function requireRuntimeAidV2(tx: Tx): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    return requireIsolatedAidV2(tx);
  }

  if (!aidV2ProductionEnabled()) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }

  const rows = await tx.$queryRaw<{dbName:string|null}[]>`
    SELECT DATABASE() AS dbName
  `;

  if (rows[0]?.dbName !== "community_connect") {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}

// FIX-PROD-06.03D
export function aidV2PublicationEnabled():boolean {
  return aidV2DevelopmentEnabled() ||
    aidV2ProductionEnabled();
}

export function aidV2WriteRoutesEnabled(){
  if(aidV2ProductionEnabled())return true;

  if(aidV2DevelopmentEnabled())return true;


  return process.env.NODE_ENV==='test'&&

    process.env.AID_V2_TEST_ROUTES_ENABLED==='true'&&

    process.env.AID_V2_TEST_WRITES_ENABLED==='true';

}

export async function requireIsolatedAidV2(

  tx:Tx

):Promise<void>{

  if(!aidV2WriteRoutesEnabled()){

    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );

  }

  const rows=await tx.$queryRaw<{

    dbName:string|null

  }[]>`

    SELECT DATABASE() AS dbName

  `;

  const database=rows[0]?.dbName??'';

  // V2 writes are currently restricted to
  // isolated test/QA databases.
  // Never write V2 fixtures into the main database.

  if(

    !(
      aidV2DevelopmentEnabled()&&
      database==='community_connect'
    )&&

    !(
      process.env.NODE_ENV==='test'&&
      /^community_connect_(test|qa)(_[a-z0-9_]+)?$/u.test(database)
    )

  ){

    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );

  }

}
