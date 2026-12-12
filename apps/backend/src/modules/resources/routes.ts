import {listResourceOwnerV2} from '../mutual-aid/aid-read-v2.service.js';
import {resourceContact} from '../mutual-aid/aid-contact.service.js';
import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {action,actor,id} from './controller.js';
import {readResourceImage} from './image.service.js';
import {resourceDirectPublishEnabled} from './policy.js';
import * as s from './service.js';

// QA-MA-005.6B

import {aidV2WriteRoutesEnabled}
  from '../mutual-aid/aid-workflow-v2.guard.js';

import {createResourceRegistrationV2,revokeResourceContactV2}
  from '../mutual-aid/aid-registration-v2.service.js';

import {reviewResourceV2}
  from '../mutual-aid/aid-review-v2.service.js';

import {completeResourceV2}
  from '../mutual-aid/aid-completion-v2.service.js';

// QA-MA-005.6A
import {
  aidV2ReadRoutesEnabled,
  aidV2NoStore,
  readResourceItemsV2,
  readResourceRegistrationV2
} from '../mutual-aid/aid-read-v2.service.js';

export function createResourceRouter(){
  return createCommunityRouter(router=>{

    // PROD-02.9A
    if (process.env.NODE_ENV === "production") {

      if (
        process.env.RESOURCE_MANAGEMENT_ENABLED !== "true" ||
        process.env.PROD_RESOURCE_READ_ENABLED !== "true" ||
        process.env.PROD_COMMUNITY_READ_ENABLED !== "true"
      ) return;

      const open =
        communityReadMiddleware("read", "optional");

      const auth =
        communityReadMiddleware("read", "required");

      const noStore: import("express").RequestHandler =
        (_req, res, next) => {
          res.setHeader("Cache-Control", "private, no-store");
          res.vary("Authorization");
          next();
        };

      const page = { query: true };
      const r = "/resources/:resourceId";
      const request = "/resource-requests/:requestId";

      router.get(
        "/resources/categories",
        ...open,
        action(() => s.categories())
      );

      router.get(
        "/resources",
        ...open,
        noStore,
        action(req => s.browse(req.query), page)
      );

      router.get(
        r,
        ...open,
        noStore,
        action(req =>
          s.publicDetail(id(req), actor(req))
        )
      );

      router.get(
        "/me/resources",
        ...auth,
        noStore,
        action(req =>
          s.ownList(actor(req), req.query),
          page
        )
      );

      router.get(
        "/me" + r,
        ...auth,
        noStore,
        action(req =>
          s.detail(actor(req), id(req))
        )
      );

      router.get(
        "/me" + r + "/active-registration",
        ...auth,
        noStore,
        action(req =>
          s.myActiveRegistration(actor(req), id(req))
        )
      );

      router.get(
        "/me/resource-requests",
        ...auth,
        noStore,
        action(req =>
          s.registrations(actor(req), req.query),
          page
        )
      );

      router.get(
        r + "/requests",
        ...auth,
        noStore,
        action(req =>
          s.registrations(
            actor(req), req.query, id(req)
          ),
          page
        )
      );

      router.get(
        request,
        ...auth,
        noStore,
        action(req =>
          s.registrationDetail(
            actor(req), id(req, "requestId")
          )
        )
      );

      router.get(
        r + "/history",
        ...auth,
        noStore,
        action(req => s.history(actor(req), id(req), req.query), page)
      );

      // PROD-02.9B
      if (resourceDirectPublishEnabled()) {

        const write =
          communityWriteMiddleware("postWrite", "json");

        const empty =
          communityWriteMiddleware("postWrite", "none");

        router.post(
          "/resources",
          ...write,
          noStore,
          action(
            req => s.save(actor(req), req.body),
            { created: true }
          )
        );

        router.patch(
          r,
          ...write,
          noStore,
          action(req =>
            s.save(actor(req), req.body, id(req))
          )
        );

        router.post(
          r + "/publish",
          ...empty,
          noStore,
          action(req =>
            s.publishResource(actor(req), id(req))
          )
        );

        router.post(
          r + "/cancel",
          ...empty,
          noStore,
          action(req => s.change(actor(req), id(req)))
        );

      }

      // PROD-02.9C
      if (
        process.env.PROD_AID_REGISTRATION_ENABLED === "true"
      ) {

        const registrationWrite =
          communityWriteMiddleware("postWrite", "json");

        const registrationEmpty =
          communityWriteMiddleware("postWrite", "none");

        router.post(
          r + "/requests",
          ...registrationWrite,
          noStore,
          action(
            req => s.register(
              actor(req), id(req), req.body
            ),
            { created: true }
          )
        );

        router.post(
          request + "/reviews",
          ...registrationWrite,
          noStore,
          action(req =>
            s.decideRegistration(
              actor(req),
              id(req, "requestId"),
              req.body
            )
          )
        );

        router.post(
          request + "/cancel",
          ...registrationEmpty,
          noStore,
          action(req =>
            s.decideRegistration(
              actor(req),
              id(req, "requestId")
            )
          )
        );

      }

      // FIX-PROD-06.03A
      {
        const write = communityWriteMiddleware("postWrite","json");
        const created = {created:true};

        if(aidV2WriteRoutesEnabled()){

      router.get(r+'/v2/content',
        ...communityReadMiddleware('read','required'),aidV2NoStore,
        action(req=>s.publishedResourceContentV2(actor(req),id(req))));
      router.patch(r+'/v2/content',
        ...communityWriteMiddleware('postWrite','json'),aidV2NoStore,
        action(req=>s.publishedResourceContentV2(actor(req),id(req),req.body??null)));

      router.post(r+'/v2/close',
        ...communityWriteMiddleware('postWrite','none'),
        aidV2NoStore,
        action(req=>s.stopAcceptingResourceV2(actor(req),id(req))));

      router.post(

        r+'/v2/registrations',

        ...write,

        aidV2NoStore,

        action(req=>

          createResourceRegistrationV2(

            actor(req),

            id(req),

            req.body

          ),

          created

        )

      );

      router.post(request+'/v2/contact/revoke',
        ...write,aidV2NoStore,
        action(req=>revokeResourceContactV2(actor(req),id(req,'requestId'),req.body)));

      router.post(

        request+'/v2/review',

        ...write,

        aidV2NoStore,

        action(req=>

          reviewResourceV2(

            actor(req),

            id(req,'requestId'),

            req.body

          )

        )

      );

      router.post(

        request+'/v2/complete',

        ...write,

        aidV2NoStore,

        action(req=>

          completeResourceV2(

            actor(req),

            id(req,'requestId'),

            req.body

          )

        )

      );

    }

    // Isolated test routes only.

    if(aidV2ReadRoutesEnabled()){

      router.get(

        r+'/v2/registrations',

        ...auth,

        aidV2NoStore,

        action(req=>

          listResourceOwnerV2(

            actor(req),

            id(req),

            req.query

          ),

          page

        )

      );

      router.get(
        r+'/v2/items',
        ...auth,
        aidV2NoStore,
        action(req=>
          readResourceItemsV2(
            actor(req),id(req)
          )
        )
      );

      router.get(
        request+'/v2/detail',
        ...auth,
        aidV2NoStore,
        action(req=>
          readResourceRegistrationV2(
            actor(req),id(req,'requestId')
          )
        )
      );

    }

      }

      // Legacy agreement routes remain independently controlled.
      return;
    }

    const open=communityReadMiddleware('read','optional'),auth=communityReadMiddleware('read','required');
    const write=communityWriteMiddleware('postWrite','json'),review=communityWriteMiddleware('moderation','json');
    const empty=communityWriteMiddleware('postWrite','none'),page={query:true},created={created:true};
    const r='/resources/:resourceId', request='/resource-requests/:requestId';

    if(aidV2WriteRoutesEnabled()){

      router.get(r+'/v2/content',
        ...communityReadMiddleware('read','required'),aidV2NoStore,
        action(req=>s.publishedResourceContentV2(actor(req),id(req))));
      router.patch(r+'/v2/content',
        ...communityWriteMiddleware('postWrite','json'),aidV2NoStore,
        action(req=>s.publishedResourceContentV2(actor(req),id(req),req.body??null)));

      router.post(r+'/v2/close',
        ...communityWriteMiddleware('postWrite','none'),
        aidV2NoStore,
        action(req=>s.stopAcceptingResourceV2(actor(req),id(req))));

      router.post(

        r+'/v2/registrations',

        ...write,

        aidV2NoStore,

        action(req=>

          createResourceRegistrationV2(

            actor(req),

            id(req),

            req.body

          ),

          created

        )

      );

      router.post(request+'/v2/contact/revoke',
        ...write,aidV2NoStore,
        action(req=>revokeResourceContactV2(actor(req),id(req,'requestId'),req.body)));

      router.post(

        request+'/v2/review',

        ...write,

        aidV2NoStore,

        action(req=>

          reviewResourceV2(

            actor(req),

            id(req,'requestId'),

            req.body

          )

        )

      );

      router.post(

        request+'/v2/complete',

        ...write,

        aidV2NoStore,

        action(req=>

          completeResourceV2(

            actor(req),

            id(req,'requestId'),

            req.body

          )

        )

      );

    }

    // Isolated test routes only.

    if(aidV2ReadRoutesEnabled()){

      router.get(

        r+'/v2/registrations',

        ...auth,

        aidV2NoStore,

        action(req=>

          listResourceOwnerV2(

            actor(req),

            id(req),

            req.query

          ),

          page

        )

      );

      router.get(
        r+'/v2/items',
        ...auth,
        aidV2NoStore,
        action(req=>
          readResourceItemsV2(
            actor(req),id(req)
          )
        )
      );

      router.get(
        request+'/v2/detail',
        ...auth,
        aidV2NoStore,
        action(req=>
          readResourceRegistrationV2(
            actor(req),id(req,'requestId')
          )
        )
      );

    }
    router.get('/resources/categories',...open,action(()=>s.categories()));
    router.get('/resources',...open,action(req=>s.browse(req.query),page));
    router.get('/resources/review/queue',...auth,action(req=>s.ownList(actor(req),req.query,true),page));
    router.get('/resources/review/registrations',...auth,action(req=>s.registrations(actor(req),req.query,undefined,true),page));
    router.get('/resources/review/:resourceId',...auth,action(req=>s.detail(actor(req),id(req),true)));
    router.get(r,...open,action(req=>s.publicDetail(id(req),actor(req))));
    router.get('/me/resources',...auth,action(req=>s.ownList(actor(req),req.query),page));
    router.get('/me'+r,...auth,action(req=>s.detail(actor(req),id(req))));
    router.get(
      '/me'+r+'/active-registration',
      ...auth,
      action(req=>s.myActiveRegistration(
        actor(req),
        id(req)
      ))
    );

    router.get('/me'+r+'/images/:mediaId',...auth,action(req=>readResourceImage(actor(req),id(req),id(req,'mediaId'))));
    router.post('/resources',...write,action(req=>s.save(actor(req),req.body),created));
    router.patch(r,...write,action(req=>s.save(actor(req),req.body,id(req))));
    router.post(r+'/publish',...empty,action(req=>s.publishResource(actor(req),id(req))));
    router.post(r+'/cancel',...empty,action(req=>s.change(actor(req),id(req))));
    router.post(r+'/reviews',...review,action(req=>s.change(actor(req),id(req),req.body)));
    router.put(r+'/media',...write,action(req=>s.linkImage(actor(req),id(req),req.body)));
    router.get(r+'/history',...auth,action(req=>s.history(actor(req),id(req),req.query),page));
    router.get(r+'/requests',...auth,action(req=>s.registrations(actor(req),req.query,id(req)),page));
    router.post(r+'/requests',...write,action(req=>s.register(actor(req),id(req),req.body),created));
    router.get('/me/resource-requests',...auth,action(req=>s.registrations(actor(req),req.query),page));
    router.get(request+'/contact',...auth,action(req=>resourceContact(actor(req),id(req,'requestId'))));
    router.get(request,...auth,action(req=>s.registrationDetail(actor(req),id(req,'requestId'))));
    router.post(request+'/reviews',...write,action(req=>s.decideRegistration(actor(req),id(req,'requestId'),req.body)));
    router.post(request+'/cancel',...empty,action(req=>s.decideRegistration(actor(req),id(req,'requestId'))));
  });
}
