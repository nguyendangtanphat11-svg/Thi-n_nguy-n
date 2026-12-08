// PROD-02.12B.2C
// PROD-02.12B.2A
import {
  testAdminNovaProvider
} from './admin-nova-provider.service.js';

import {
  readAdminNovaStatistics
} from './admin-nova-statistics.service.js';

import {runAdminNovaChat} from './admin-nova-chat.service.js';

import {getPrismaClient as novaAdminPrisma} from '../../config/prisma.js';
import {requireModerationTransactionAuthorization as authorizeNovaAdmin} from './moderation.authorization.js';

import {listAdminCatalog,manageAdminCatalog} from './admin-catalog.service.js';
import {listAdminAidMonitor} from './admin-aid-monitor.service.js';
import {listAdminAid,manageAdminAid} from './admin-aid-management.service.js';
import {listAdminOrganizationRecords,manageAdminOrganizationRecord,readAdminOrganizationDetail,removeAdminOrganizationMember} from './admin-organization-management.service.js';
import {listAdminGroups,manageAdminGroup,listAdminGroupMembers,removeAdminGroupMember} from './admin-group-management.service.js';
import { listAdminComments, manageAdminComment } from "./moderation-comment-admin.service.js";
import { sendCommunityVideo } from "../media/media-video-response.js";
import { requireModerationServiceAuthorization } from "./moderation.authorization.js";
import { loadVideoModerationSnapshot } from "./moderation.service.js";
import { manageAdminMedia, listAdminPostMedia, readAdminPostImage, readAdminPostVideo } from "./moderation-post-media.service.js";
import { listAdminPostComments, manageComment } from "../comments/comment-management.service.js";
// D09 — moderator endpoints, opt-in service gates remain closed by default.
import { createCommunityRouter } from "../community/community-router.js";
import { moderationQueueController } from "./moderation-queue.controller.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { createModerationReviewController, applyModerationDecisionController } from "./moderation.controller.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { listModerationCommunityQueue,decideCommunityReport,readAdminReport } from "./moderation-community-queue.service.js";
import { listAdminPosts, manageAdminPost } from "./moderation-post-admin.service.js";
export const moderationRouter = createCommunityRouter(router => {

  // NOVA-ADMIN-04
  router.post(

    '/moderation/nova/provider-test',

    ...communityWriteMiddleware('moderation','json'),

    async(req,res,next)=>{

      const controller=new AbortController();

      const disconnect=()=>controller.abort();

      res.once('close',disconnect);

      try{

        communityEmptyBodySchema.parse(req.query);

        res.setHeader('Cache-Control','no-store');
        res.vary('Authorization');

        const result=await testAdminNovaProvider(

          getCommunityActor(req),

          req.body,

          controller.signal

        );

        if(!controller.signal.aborted){
          res.json(result);
        }

      }catch(error){

        if(!controller.signal.aborted){
          next(error);
        }

      }finally{

        res.removeListener('close',disconnect);

      }

    }

  );


  // NOVA-ADMIN-03
  router.get(
    '/moderation/nova/statistics',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{

      try{

        communityEmptyBodySchema.parse(req.query);

        res.setHeader('Cache-Control','no-store');
        res.vary('Authorization');

        const result=
          await readAdminNovaStatistics(
            getCommunityActor(req)
          );

        res.json(result);

      }catch(error){

        next(error);

      }

    }
  );


  // NOVA-ADMIN-02
  router.post(
    '/moderation/nova/chat',
    ...communityWriteMiddleware('moderation','json'),
    async(req,res,next)=>{

      const controller=new AbortController();

      const disconnect=()=>controller.abort();

      res.once('close',disconnect);

      try{

        communityEmptyBodySchema.parse(req.query);

        res.setHeader('Cache-Control','no-store');
        res.vary('Authorization');

        const result=await runAdminNovaChat(
          getCommunityActor(req),
          req.body,
          controller.signal
        );

        if(!controller.signal.aborted){
          res.json(result);
        }

      }catch(error){

        if(!controller.signal.aborted){
          next(error);
        }

      }finally{

        res.removeListener('close',disconnect);

      }

    }
  );


  // NOVA-ADMIN-01A
  router.get(
    '/moderation/nova/status',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{

      try{

        communityEmptyBodySchema.parse(req.query);

        const actor=getCommunityActor(req);

        await novaAdminPrisma().$transaction(
          async tx=>{
            await authorizeNovaAdmin(tx,actor);
          },
          {isolationLevel:'Serializable'}
        );

        const env=process.env;

        const flag=(key:string)=>
          env[key]?.trim().toLowerCase()==='true';

        const present=(key:string)=>
          Boolean(env[key]?.trim());

        const providers=[
          'GROQ','GEMINI','CLOUDFLARE','OLLAMA'
        ];

        const secrets=[
          env.GROQ_API_KEY,
          env.GEMINI_API_KEY,
          env.CLOUDFLARE_API_TOKEN,
          env.CLOUDFLARE_ACCOUNT_ID
        ].filter(Boolean);

        function model(key:string){

          const value=env[key]?.trim()??'';

          if(
            !value||
            !/^[a-zA-Z0-9_./:@-]{1,120}$/.test(value)||
            secrets.some(secret=>secret&&value.includes(secret))
          ){
            return null;
          }

          return value;
        }

        const selected=(
          env.NOVA_CHAT_PROVIDER||
          env.NOVA_PROVIDER||
          ''
        ).trim().toUpperCase();

        const order=(env.NOVA_PROVIDER_ORDER??'')
          .split(',')
          .map(v=>v.trim().toUpperCase())
          .filter(v=>providers.includes(v));

        res.setHeader('Cache-Control','no-store');
        res.vary('Authorization');

        res.json({

          enabled:flag('NOVA_ENABLED'),

          selectedProvider:
            ['AUTO',...providers].includes(selected)
              ?selected:null,

          order:[...new Set(order)],

          providers:[

            {
              id:'GROQ',
              name:'Groq',
              model:model('GROQ_MODEL'),
              configured:present('GROQ_API_KEY')
            },

            {
              id:'GEMINI',
              name:'Gemini',
              model:model('GEMINI_MODEL'),
              configured:present('GEMINI_API_KEY')
            },

            {
              id:'CLOUDFLARE',
              name:'Cloudflare',
              model:model('CLOUDFLARE_MODEL'),
              configured:
                present('CLOUDFLARE_ACCOUNT_ID')&&
                present('CLOUDFLARE_API_TOKEN')
            },

            {
              id:'OLLAMA',
              name:'Ollama',
              model:model('OLLAMA_MODEL'),
              configured:
                present('OLLAMA_BASE_URL')&&
                present('OLLAMA_MODEL')
            }

          ],

          settings:[

            {
              label:'Chat người dùng',
              enabled:flag('NOVA_CHAT_ENABLED')
            },
            {
              label:'Lịch sử trò chuyện',
              enabled:flag('NOVA_HISTORY_ENABLED')
            },
            {
              label:'Nhà cung cấp bên ngoài',
              enabled:flag('NOVA_EXTERNAL_PROVIDERS_ENABLED')
            },
            {
              label:'Nhà cung cấp dự phòng',
              enabled:flag('NOVA_PROVIDER_FALLBACK_ENABLED')
            },
            {
              label:'Gợi ý bằng AI',
              enabled:flag('NOVA_SUGGESTION_ENABLED')
            },
            {
              label:'Phân loại bằng AI',
              enabled:flag('NOVA_CLASSIFICATION_ENABLED')
            }

          ]

        });

      }catch(error){
        next(error);
      }

    }
  );


  router.get('/moderation/catalogs/:kind',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{
      try{
        res.setHeader('Cache-Control','no-store');

        res.json(await listAdminCatalog(
          getCommunityActor(req),
          req.params.kind,
          req.query
        ));

      }catch(e){next(e);}
    }
  );

  router.post('/moderation/catalogs/:kind/manage',
    ...communityWriteMiddleware('moderation','json'),
    async(req,res,next)=>{
      try{
        communityEmptyBodySchema.parse(req.query);
        res.setHeader('Cache-Control','no-store');

        res.json(await manageAdminCatalog(
          getCommunityActor(req),
          req.params.kind,
          req.body
        ));

      }catch(e){next(e);}
    }
  );


  router.get('/moderation/aid-monitor/:kind',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{
      try{
        res.setHeader('Cache-Control','no-store');

        res.json(await listAdminAidMonitor(
          getCommunityActor(req),
          req.params.kind,
          req.query
        ));

      }catch(e){next(e);}
    }
  );


  router.get('/moderation/aid/:kind',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{
      try{
        res.setHeader('Cache-Control','no-store');
        res.json(await listAdminAid(
          getCommunityActor(req),
          req.params.kind,
          req.query
        ));
      }catch(e){next(e);}
    }
  );

  router.post('/moderation/aid/:kind/:id/manage',
    ...communityWriteMiddleware('moderation','json'),
    async(req,res,next)=>{
      try{
        communityEmptyBodySchema.parse(req.query);
        res.setHeader('Cache-Control','no-store');
        res.json(await manageAdminAid(
          getCommunityActor(req),
          req.params.kind,
          req.params.id,
          req.body
        ));
      }catch(e){next(e);}
    }
  );


  router.get('/moderation/organization-records/:kind/:id/detail',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{
      try{
        res.setHeader('Cache-Control','no-store');
        res.json(await readAdminOrganizationDetail(
          getCommunityActor(req),
          req.params.kind,
          req.params.id,
          req.query
        ));
      }catch(e){next(e);}
    }
  );

  router.post('/moderation/organizations/:orgId/members/:memberId/remove',
    ...communityWriteMiddleware('moderation','json'),
    async(req,res,next)=>{
      try{
        communityEmptyBodySchema.parse(req.query);
        res.setHeader('Cache-Control','no-store');
        res.json(await removeAdminOrganizationMember(
          getCommunityActor(req),
          req.params.orgId,
          req.params.memberId,
          req.body
        ));
      }catch(e){next(e);}
    }
  );


  router.get('/moderation/organization-records/:kind',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{
      try{
        res.setHeader('Cache-Control','no-store');
        res.json(await listAdminOrganizationRecords(
          getCommunityActor(req),
          req.params.kind,
          req.query
        ));
      }catch(e){next(e);}
    }
  );

  router.post('/moderation/organization-records/:kind/:id/manage',
    ...communityWriteMiddleware('moderation','json'),
    async(req,res,next)=>{
      try{
        communityEmptyBodySchema.parse(req.query);
        res.setHeader('Cache-Control','no-store');
        res.json(await manageAdminOrganizationRecord(
          getCommunityActor(req),
          req.params.kind,
          req.params.id,
          req.body
        ));
      }catch(e){next(e);}
    }
  );


  router.get('/moderation/groups/:groupId/members',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{
      try{
        res.setHeader('Cache-Control','no-store');
        res.json(await listAdminGroupMembers(
          getCommunityActor(req),
          req.params.groupId,
          req.query
        ));
      }catch(e){next(e);}
    }
  );

  router.post('/moderation/groups/:groupId/members/:memberId/remove',
    ...communityWriteMiddleware('moderation','json'),
    async(req,res,next)=>{
      try{
        communityEmptyBodySchema.parse(req.query);
        res.setHeader('Cache-Control','no-store');
        res.json(await removeAdminGroupMember(
          getCommunityActor(req),
          req.params.groupId,
          req.params.memberId,
          req.body
        ));
      }catch(e){next(e);}
    }
  );


  router.get('/moderation/groups',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{
      try{
        res.setHeader('Cache-Control','no-store');
        res.json(await listAdminGroups(
          getCommunityActor(req),
          req.query
        ));
      }catch(e){next(e);}
    }
  );

  router.post('/moderation/groups/:groupId/manage',
    ...communityWriteMiddleware('moderation','json'),
    async(req,res,next)=>{
      try{
        communityEmptyBodySchema.parse(req.query);
        res.setHeader('Cache-Control','no-store');
        res.json(await manageAdminGroup(
          getCommunityActor(req),
          req.params.groupId,
          req.body
        ));
      }catch(e){next(e);}
    }
  );

  router.get('/moderation/media',...communityReadMiddleware('read','required'),async(req,res,next)=>{
    try{ res.setHeader("Cache-Control","private, no-store"); res.vary("Authorization");  res.json(await listAdminPostMedia(getCommunityActor(req),req.query)); } catch(e) { next(e); }
  });
  router.post('/moderation/media/:mediaId/manage',...communityWriteMiddleware('moderation','json'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.setHeader('Cache-Control','no-store');res.json(await manageAdminMedia(getCommunityActor(req),req.params.mediaId,req.body));}catch(e){next(e);}});
  router.post('/moderation/media/:mediaId/video-review',...communityWriteMiddleware('moderation','json'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);communityEmptyBodySchema.parse(req.body);res.setHeader('Cache-Control','no-store');res.json(await loadVideoModerationSnapshot(getCommunityActor(req),req.params.mediaId));}catch(e){next(e);}});
  router.get("/moderation/posts/:postId/media/:mediaId/video",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{ res.setHeader("Cache-Control","private, no-store"); res.vary("Authorization"); communityEmptyBodySchema.parse(req.query);await sendCommunityVideo(req,res,()=>readAdminPostVideo(getCommunityActor(req),req.params.postId,req.params.mediaId));}catch(e){next(e);}});
  router.get("/moderation/posts/:postId/media/:mediaId",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{ res.setHeader("Cache-Control","private, no-store"); res.vary("Authorization"); communityEmptyBodySchema.parse(req.query);res.json(await readAdminPostImage(getCommunityActor(req),req.params.postId,req.params.mediaId));}catch(e){next(e);}});
  router.get("/moderation/posts/:postId/comments",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.json(await listAdminPostComments(getCommunityActor(req),req.params.postId,req.query));}catch(e){next(e);}});
  router.post("/moderation/posts/:postId/comments/:commentId/manage",...communityWriteMiddleware("moderation","json"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);requireModerationServiceAuthorization(getCommunityActor(req));await manageComment(getCommunityActor(req),req.params.postId,req.params.commentId,req.body);res.sendStatus(204);}catch(e){next(e);}});
  router.get("/moderation/posts", ...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await listAdminPosts(getCommunityActor(req),req.query));}catch(e){next(e);}});
  router.post("/moderation/posts/:postId/manage", ...communityWriteMiddleware("moderation","json"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await manageAdminPost(getCommunityActor(req),req.params.postId,req.body));}catch(e){next(e);}});
  // Both POSTs use the dedicated moderator rate-limit group. Authorization
  // and session/MFA checks remain in the existing service and transaction.
  router.get("/moderation/comments/directory", ...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await listAdminComments(getCommunityActor(req),req.query));}catch(e){next(e);}});
  router.post("/moderation/comments/:commentId/manage", ...communityWriteMiddleware("moderation","json"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.setHeader("Cache-Control","no-store");res.json(await manageAdminComment(getCommunityActor(req),req.params.commentId,req.body));}catch(e){next(e);}});
  router.get("/moderation/comments", ...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.json(await listModerationCommunityQueue(getCommunityActor(req),req.query,"COMMENT"));}catch(e){next(e);}});
  router.get("/moderation/reports", ...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.setHeader("Cache-Control","no-store");res.json(await listModerationCommunityQueue(getCommunityActor(req),req.query,"REPORT"));}catch(e){next(e);}});
  router.get("/moderation/reports/:reportId/detail", ...communityReadMiddleware("read","required"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.setHeader("Cache-Control","no-store");res.json(await readAdminReport(getCommunityActor(req),req.params.reportId));}catch(e){next(e);}});
  router.post("/moderation/reports/:reportId/decision", ...communityWriteMiddleware("moderation","json"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.setHeader("Cache-Control","no-store");res.json(await decideCommunityReport(getCommunityActor(req),req.params.reportId,req.body));}catch(e){next(e);}});
  router.get("/moderation/queue", ...communityReadMiddleware("read", "required"), moderationQueueController);
  router.post("/moderation/reviews", ...communityWriteMiddleware("moderation", "json"), createModerationReviewController);
  router.post("/moderation/decisions", ...communityWriteMiddleware("moderation", "json"), applyModerationDecisionController);
});
