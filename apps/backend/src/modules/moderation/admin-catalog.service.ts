// ADMIN-02C.8B
import {z} from 'zod';
import {createHash} from 'node:crypto';
import type {Prisma} from '../../generated/prisma/client.js';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {
  communityIdSchema,
  communityPageQuerySchema
} from '../community/community.validator.js';
import {
  buildCommunityPageWindow,
  finishCommunityPage
} from '../community/community-pagination.js';
import {
  requireModerationTransactionAuthorization
} from './moderation.authorization.js';
import {
  mapInteractionDatabaseError
} from '../interactions/interaction-error.policy.js';

const kinds=z.enum([
  'posts',
  'groups',
  'campaigns',
  'support',
  'resources',
  'skills',
  'locations',
  'areas',
  'incidents'
]);

type Kind=z.infer<typeof kinds>;

const querySchema=communityPageQuerySchema.extend({
  q:z.string().trim().min(1).max(150).optional(),
  active:z.enum(['true','false']).optional()
});

const fields={
  name:z.string().trim().min(1).max(150),
  description:z.string().trim().max(5000),
  active:z.boolean(),
  code:z.string().trim().regex(/^[A-Za-z0-9_-]{1,50}$/).optional()
};

const revisionSchema=z.string().regex(/^[a-f0-9]{64}$/);

const manageSchema=z.discriminatedUnion('action',[
  z.strictObject({
    action:z.literal('CREATE'),
    ...fields
  }),
  z.strictObject({
    action:z.literal('EDIT'),
    id:communityIdSchema,
    revision:revisionSchema,
    ...fields
  }),
  z.strictObject({
    action:z.literal('DELETE'),
    id:communityIdSchema,
    revision:revisionSchema
  })
]);

type Operation=
  | {action:'LIST';query:z.infer<typeof querySchema>}
  | z.infer<typeof manageSchema>;

type CatalogRow={
  id:bigint;
  name:string;
  description?:string|null;
  code?:string;
  area_type?:string;
  parent_id?:bigint|null;
  is_active:boolean;
  _count:Record<string,number>;
};

function gate(write=false){

  if(
    process.env.MODERATION_REVIEW_ENABLED!=='true'||
    (write&&process.env.MODERATION_WRITE_ENABLED!=='true')||
    !['development','test'].includes(process.env.NODE_ENV??'')
  ){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}

function toDto(row:CatalogRow){

  const references=Object.values(row._count)
    .reduce((sum,n)=>sum+n,0);

  const item={
    id:String(row.id),
    name:row.name,
    description:row.description??'',
    code:row.code??'',
    areaType:row.area_type??'',
    parentId:row.parent_id==null?'':String(row.parent_id),
    active:row.is_active,
    references
  };

  return {
    ...item,
    revision:createHash('sha256')
      .update(JSON.stringify(item))
      .digest('hex')
  };
}

async function audit(
  tx:Prisma.TransactionClient,
  actor:bigint,
  kind:Kind,
  id:bigint,
  action:string
){

  await tx.audit_logs.create({
    data:{
      actor_id:actor,
      entity_type:'CATALOG_'+kind.toUpperCase(),
      entity_id:id,
      action:'ADMIN_CATALOG_'+action
    },
    select:{id:true}
  });
}

async function execute(
  tx:Prisma.TransactionClient,
  admin:bigint,
  kind:Kind,
  op:Operation
){

  switch(kind){


    case 'areas':{

      const selection={
        id:true,
        name:true,
        code:true,
        area_type:true,
        parent_id:true,
        is_active:true,
        _count:{
          select:{other_administrative_areas:true,area_coordinators:true,campaigns:true,community_groups:true,donation_resources:true,incidents:true,locations:true,organizations:true,posts:true,support_requests:true,user_profiles:true,volunteer_profiles:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.administrative_areas.findMany({
          where:{
            ...(query.q?{
              OR:[{name:{contains:query.q}},{code:{contains:query.q}}]
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        if(!op.code){
          throw new CommunityError('INVALID_REQUEST_BODY');
        }
        if(op.code.length>30){
          throw new CommunityError('INVALID_REQUEST_BODY');
        }

        const row=await tx.administrative_areas.create({
          data:{
            name:op.name,
            code:op.code,
            area_type:'PROVINCE',
            parent_id:null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.administrative_areas.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        if(op.code!==undefined&&op.code!==current.code){
          throw new CommunityError('CONFLICT');
        }
        if(
          current.is_active!==op.active&&
          before.references>0
        ){
          throw new CommunityError('CONFLICT');
        }

        await tx.administrative_areas.update({
          where:{id},
          data:{
            name:op.name,

            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.administrative_areas.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }



    case 'incidents':{

      const selection={
        id:true,
        name:true,
        code:true,
        is_active:true,
        _count:{
          select:{incidents:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.incident_categories.findMany({
          where:{
            ...(query.q?{
              OR:[{name:{contains:query.q}},{code:{contains:query.q}}]
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        if(!op.code){
          throw new CommunityError('INVALID_REQUEST_BODY');
        }

        const row=await tx.incident_categories.create({
          data:{
            name:op.name,
            code:op.code,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.incident_categories.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        if(op.code!==undefined&&op.code!==current.code){
          throw new CommunityError('CONFLICT');
        }

        await tx.incident_categories.update({
          where:{id},
          data:{
            name:op.name,

            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.incident_categories.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }



    case 'posts':{

      const selection={
        id:true,
        name:true,
        description:true,
        is_active:true,
        _count:{
          select:{posts:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.post_categories.findMany({
          where:{
            ...(query.q?{
              name:{contains:query.q}
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        const row=await tx.post_categories.create({
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.post_categories.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        await tx.post_categories.update({
          where:{id},
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.post_categories.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }


    case 'groups':{

      const selection={
        id:true,
        name:true,
        description:true,
        is_active:true,
        _count:{
          select:{community_groups:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.group_categories.findMany({
          where:{
            ...(query.q?{
              name:{contains:query.q}
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        const row=await tx.group_categories.create({
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.group_categories.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        await tx.group_categories.update({
          where:{id},
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.group_categories.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }


    case 'campaigns':{

      const selection={
        id:true,
        name:true,
        description:true,
        is_active:true,
        _count:{
          select:{campaigns:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.campaign_categories.findMany({
          where:{
            ...(query.q?{
              name:{contains:query.q}
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        const row=await tx.campaign_categories.create({
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.campaign_categories.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        await tx.campaign_categories.update({
          where:{id},
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.campaign_categories.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }


    case 'support':{

      const selection={
        id:true,
        name:true,
        description:true,
        is_active:true,
        _count:{
          select:{support_requests:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.support_categories.findMany({
          where:{
            ...(query.q?{
              name:{contains:query.q}
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        const row=await tx.support_categories.create({
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.support_categories.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        await tx.support_categories.update({
          where:{id},
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.support_categories.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }


    case 'resources':{

      const selection={
        id:true,
        name:true,
        description:true,
        is_active:true,
        _count:{
          select:{donation_resources:true,support_request_items:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.resource_categories.findMany({
          where:{
            ...(query.q?{
              name:{contains:query.q}
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        const row=await tx.resource_categories.create({
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.resource_categories.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        await tx.resource_categories.update({
          where:{id},
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.resource_categories.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }


    case 'skills':{

      const selection={
        id:true,
        name:true,
        description:true,
        is_active:true,
        _count:{
          select:{volunteer_skills:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.skills.findMany({
          where:{
            ...(query.q?{
              name:{contains:query.q}
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        const row=await tx.skills.create({
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.skills.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        await tx.skills.update({
          where:{id},
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.skills.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }


    case 'locations':{

      const selection={
        id:true,
        name:true,
        description:true,
        is_active:true,
        _count:{
          select:{location_suggestions:true,locations:true}
        }
      } as const;

      if(op.action==='LIST'){

        const query=op.query;
        const window=buildCommunityPageWindow(query);

        const rows=await tx.location_categories.findMany({
          where:{
            ...(query.q?{
              name:{contains:query.q}
            }:{}),
            ...(query.active===undefined?{}:{
              is_active:query.active==='true'
            }),
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            })
          },
          select:selection,
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(
          rows,query,r=>r.id
        );

        return {
          items:page.items.map(toDto),
          nextCursor:page.nextCursor
        };
      }

      if(op.action==='CREATE'){

        const row=await tx.location_categories.create({
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          },
          select:{id:true}
        });

        await audit(tx,admin,kind,row.id,'CREATE');

        return {
          id:String(row.id),
          status:'CREATED'
        };
      }

      const id=BigInt(op.id);

      const current=await tx.location_categories.findUnique({
        where:{id},
        select:selection
      });

      if(!current){
        throw new CommunityError('NOT_FOUND');
      }

      const before=toDto(current);

      if(before.revision!==op.revision){
        throw new CommunityError('CONFLICT');
      }

      if(op.action==='EDIT'){

        await tx.location_categories.update({
          where:{id},
          data:{
            name:op.name,
            description:op.description||null,
            is_active:op.active
          }
        });

        await audit(tx,admin,kind,id,'EDIT');

        return {
          id:String(id),
          status:'UPDATED'
        };
      }

      // Hard delete only if no record references this catalog.

      if(before.references!==0){
        throw new CommunityError('CONFLICT');
      }

      const linkedAppeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:'CATALOG_'+kind.toUpperCase(),
              entity_id:id
            }
          }
        }
      });

      if(linkedAppeals){
        throw new CommunityError('CONFLICT');
      }

      await tx.location_categories.delete({
        where:{id}
      });

      await audit(tx,admin,kind,id,'HARD_DELETE');

      return {
        id:String(id),
        status:'DELETED'
      };
    }


  }
}

async function run(
  actor:CommunityActor,
  kind:Kind,
  operation:Operation
){

  const write=operation.action!=='LIST';

  if (process.env.NODE_ENV === "production" && !write) {
    requireProd032Admin();
  } else {
    gate(write);
  }

  try{

    return await getPrismaClient().$transaction(async tx=>{

      const admin=
        await requireModerationTransactionAuthorization(
          tx,actor
        );

      const result=await execute(
        tx,admin,kind,operation
      );

      await requireModerationTransactionAuthorization(
        tx,actor
      );

      if (process.env.NODE_ENV === "production" && !write) {
    requireProd032Admin();
  } else {
    gate(write);
  }

      return result;

    },{
      isolationLevel:
        process.env.NODE_ENV === "production" && !write
          ? "ReadCommitted"
          : "Serializable",
      timeout:15000
    });

  }catch(e){

    if(
      e&&typeof e==='object'&&'code' in e&&
      (e.code==='P2002'||e.code==='P2003')
    ){
      throw new CommunityError('CONFLICT');
    }

    throw mapInteractionDatabaseError(e);
  }
}

export function listAdminCatalog(
  actor:CommunityActor,
  kindInput:unknown,
  input:unknown
){

  return run(
    actor,
    kinds.parse(kindInput),
    {
      action:'LIST',
      query:querySchema.parse(input)
    }
  );
}

export function manageAdminCatalog(
  actor:CommunityActor,
  kindInput:unknown,
  input:unknown
){

  return run(
    actor,
    kinds.parse(kindInput),
    manageSchema.parse(input)
  );
}

// PROD-03.2A
function requireProd032Admin(write = false): void {

  if (
    process.env.NODE_ENV !== "production" ||
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
    process.env.MODERATION_REVIEW_ENABLED !== "true" ||
    (
      write &&
      process.env.MODERATION_WRITE_ENABLED !== "true"
    )
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}
