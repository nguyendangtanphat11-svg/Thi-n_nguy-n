import type {CommunityActor}
 from '../community/community.types.js';

import {CommunityError}
 from '../../errors/community.error.js';

import {runMessengerReadTransaction}
 from './messenger-conversation.service.js';

import {createMessengerConversationRepository}
 from './messenger-conversation.repository.js';

import {parseDirectDetail}
 from './messenger-conversation.validator.js';

export async function getMessengerAidContext(
 actor:CommunityActor,
 params:unknown
){
 const conversationId=parseDirectDetail(params);

 return runMessengerReadTransaction(
  actor,
  async(tx,uid)=>{

   const conversation=
    await createMessengerConversationRepository(tx)
     .detail(uid,conversationId);

   if(!conversation){
    throw new CommunityError('NOT_FOUND');
   }

   const peer=conversation.peerUserId;

   const support=
    process.env.SUPPORT_MANAGEMENT_ENABLED==='true'
    ?await tx.support_pledges.findMany({
     where:{
      organization_id:null,

      status:{
       in:['APPROVED','IN_PROGRESS']
      },

      OR:[
       {
        pledger_id:uid,
        support_requests:{
         requester_id:peer,
         status:{
          in:['APPROVED','IN_PROGRESS']
         }
        }
       },
       {
        pledger_id:peer,
        support_requests:{
         requester_id:uid,
         status:{
          in:['APPROVED','IN_PROGRESS']
         }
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
        title:true,
        requester_id:true
       }
      }
     },

     orderBy:{id:'desc'},
     take:6
    })
    :[];

   const resources=
    process.env.RESOURCE_MANAGEMENT_ENABLED==='true'
    ?await tx.resource_requests.findMany({

     where:{
      status:'APPROVED',

      donation_resources:{
       organization_id:null,
       sponsor_id:null,

       status:{
        in:['AVAILABLE','RESERVED','IN_PROGRESS']
       }
      },

      OR:[
       {
        requester_id:uid,
        donation_resources:{
         donor_id:peer
        }
       },
       {
        requester_id:peer,
        donation_resources:{
         donor_id:uid
        }
       }
      ]
     },

     select:{
      id:true,
      status:true,
      requester_id:true,
      resource_id:true,

      donation_resources:{
       select:{
        name:true,
        donor_id:true
       }
      }
     },

     orderBy:{id:'desc'},
     take:6
    })
    :[];

   return {

    conversationId:String(conversationId),

    hasMore:
     support.length>5||resources.length>5,

    items:[

     ...support.slice(0,5).map(row=>({

      kind:'support' as const,

      registrationId:String(row.id),

      sourceId:String(row.support_request_id),

      title:row.support_requests.title,

      status:row.status,

      isOwner:
       row.support_requests.requester_id===uid

     })),

     ...resources.slice(0,5).map(row=>({

      kind:'resource' as const,

      registrationId:String(row.id),

      sourceId:String(row.resource_id),

      title:row.donation_resources.name,

      status:row.status,

      isOwner:
       row.donation_resources.donor_id===uid

     }))

    ]

   };

  }
 );
}