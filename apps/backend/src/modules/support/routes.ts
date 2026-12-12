import {listSupportOwnerV2} from '../mutual-aid/aid-read-v2.service.js';
import {supportContact} from '../mutual-aid/aid-contact.service.js';
import {readSupportImage} from './image.service.js';
import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {action,actor,id} from './controller.js';
import * as s from './service.js';

// QA-MA-005.6B

import {aidV2WriteRoutesEnabled}
  from '../mutual-aid/aid-workflow-v2.guard.js';

import {createSupportRegistrationV2,revokeSupportContactV2}
  from '../mutual-aid/aid-registration-v2.service.js';

import {reviewSupportV2}
  from '../mutual-aid/aid-review-v2.service.js';

import {completeSupportV2}
  from '../mutual-aid/aid-completion-v2.service.js';

// QA-MA-005.6A
import {
  aidV2ReadRoutesEnabled,
  aidV2NoStore,
  readSupportItemsV2,
  readSupportRegistrationV2
} from '../mutual-aid/aid-read-v2.service.js';

// Production activation requires verified database grants and acceptance.
export function createSupportRouter() {
  return createCommunityRouter(router=>{
    const publicRead=communityReadMiddleware('read','optional');
    const privateRead=communityReadMiddleware('read','required');
    const write=communityWriteMiddleware('postWrite','json');
    const decide=communityWriteMiddleware('moderation','json');
    const empty=communityWriteMiddleware('postWrite','none');
    const page={query:true}, created={created:true};
    const root='/support/requests';
    const request=root+'/:requestId';
    const pledge='/support/pledges/:pledgeId';

    if(aidV2WriteRoutesEnabled()){

      router.get(request+'/v2/content',
        ...communityReadMiddleware('read','required'),aidV2NoStore,
        action(req=>s.publishedSupportContentV2(actor(req),id(req))));
      router.patch(request+'/v2/content',
        ...communityWriteMiddleware('postWrite','json'),aidV2NoStore,
        action(req=>s.publishedSupportContentV2(actor(req),id(req),req.body??null)));

      router.post(request+'/v2/close',
        ...communityWriteMiddleware('postWrite','none'),
        aidV2NoStore,
        action(req=>s.stopAcceptingSupportV2(actor(req),id(req))));

      router.post(

        request+'/v2/registrations',

        ...write,

        aidV2NoStore,

        action(req=>

          createSupportRegistrationV2(

            actor(req),

            id(req),

            req.body

          ),

          created

        )

      );

      router.post(pledge+'/v2/contact/revoke',
        ...write,aidV2NoStore,
        action(req=>revokeSupportContactV2(actor(req),id(req,'pledgeId'),req.body)));

      router.post(

        pledge+'/v2/review',

        ...write,

        aidV2NoStore,

        action(req=>

          reviewSupportV2(

            actor(req),

            id(req,'pledgeId'),

            req.body

          )

        )

      );

      router.post(

        pledge+'/v2/complete',

        ...write,

        aidV2NoStore,

        action(req=>

          completeSupportV2(

            actor(req),

            id(req,'pledgeId'),

            req.body

          )

        )

      );

    }

    // Isolated test routes only.

    if(aidV2ReadRoutesEnabled()){

      router.get(

        request+'/v2/registrations',

        ...privateRead,

        aidV2NoStore,

        action(req=>

          listSupportOwnerV2(

            actor(req),

            id(req),

            req.query

          ),

          page

        )

      );

      router.get(
        request+'/v2/items',
        ...privateRead,
        aidV2NoStore,
        action(req=>
          readSupportItemsV2(
            actor(req),id(req)
          )
        )
      );

      router.get(
        pledge+'/v2/detail',
        ...privateRead,
        aidV2NoStore,
        action(req=>
          readSupportRegistrationV2(
            actor(req),id(req,'pledgeId')
          )
        )
      );

    }
    router.get('/support/categories',...publicRead,action(()=>s.categories()));
    router.get(root,...publicRead,action(req=>s.browse(req.query),page));
    router.get(request,...publicRead,action(req=>s.publicDetail(id(req),actor(req))));
    router.get('/me/support/requests',...privateRead,action(req=>s.mine(actor(req),req.query),page));
    router.get('/me/support/requests/:requestId',...privateRead,action(req=>s.ownDetail(actor(req),id(req))));
    router.get(
      '/me/support/requests/:requestId/active-registration',
      ...privateRead,
      action(req=>s.myActivePledge(
        actor(req),
        id(req)
      ))
    );

    router.get('/me/support/requests/:requestId/images/:mediaId',...privateRead,action(req=>readSupportImage(actor(req),id(req),id(req,'mediaId'))));
    router.post(root,...write,action(req=>s.saveRequest(actor(req),req.body),created));
    router.post(root+'/complete',...write,action(req=>s.createCompleteRequest(actor(req),req.body),created));
    router.patch(request,...write,action(req=>s.saveRequest(actor(req),req.body,id(req))));
    router.post(request+'/publish',...empty,action(req=>s.publishRequest(actor(req),id(req))));
    router.post(request+'/withdraw',...empty,action(req=>s.withdrawPublishedRequest(actor(req),id(req))));
    router.get(pledge+'/contact',...privateRead,action(req=>supportContact(actor(req),id(req,'pledgeId'))));
    router.post(request+'/cancel',...empty,action(req=>s.decideRequest(actor(req),id(req),undefined,true)));
    router.post(request+'/reviews',...decide,action(req=>s.decideRequest(actor(req),id(req),req.body)));
    router.post(request+'/updates',...write,action(req=>s.progress(actor(req),id(req),req.body),created));
    router.post(request+'/items',...write,action(req=>s.saveItem(actor(req),id(req),req.body),created));
    router.patch(request+'/items/:itemId',...write,action(req=>s.saveItem(actor(req),id(req),req.body,id(req,'itemId'))));
    router.put(request+'/media',...write,action(req=>s.linkMedia(actor(req),id(req),req.body)));
    router.post(request+'/pledges',...write,action(req=>s.createPledge(actor(req),id(req),req.body),created));
    router.get(request+'/pledges',...privateRead,action(req=>s.listPledges(actor(req),req.query,id(req)),page));
    router.get('/me/support/pledges',...privateRead,action(req=>s.listPledges(actor(req),req.query),page));
    router.post(pledge+'/reviews',...decide,action(req=>s.decidePledge(actor(req),id(req,'pledgeId'),req.body)));
    router.post(pledge+'/cancel',...empty,action(req=>s.decidePledge(actor(req),id(req,'pledgeId'),undefined,true)));
    router.get('/support/coordinator/requests',...privateRead,action(req=>s.reviewQueue(actor(req),req.query),page));
    router.get('/support/coordinator/requests/:requestId',...privateRead,action(req=>s.reviewDetail(actor(req),id(req))));
    router.get('/support/coordinator/pledges',...privateRead,action(req=>s.reviewQueue(actor(req),req.query,true),page));
    router.get(pledge,...privateRead,action(req=>s.pledgeDetail(actor(req),id(req,'pledgeId'))));
    router.get(request+'/assignments',...privateRead,action(req=>s.assignments(actor(req),id(req),req.query),page));
    const assigned=request+'/assignments/:assignmentId';
    router.get(assigned,...privateRead,action(req=>s.assignmentDetail(actor(req),id(req),id(req,'assignmentId'))));
    router.post(assigned+'/cancel',...empty,action(req=>s.assignmentDetail(actor(req),id(req),id(req,'assignmentId'),'CANCELLED')));
    router.post(assigned+'/complete',...empty,action(req=>s.assignmentDetail(actor(req),id(req),id(req,'assignmentId'),'COMPLETED')));
    router.post(request+'/assignments',...decide,action(req=>s.assign(actor(req),id(req),req.body),created));
  });
}
