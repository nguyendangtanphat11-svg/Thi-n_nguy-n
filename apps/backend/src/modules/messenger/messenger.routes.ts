import {messengerReportReviewEnabled} from './messenger-report-review.service.js';
import {
  requireMessengerReadEnabled,
  requireMessengerDirectWriteEnabled
} from "./messenger-conversation.service.js";

import {getAidCompletion} from "../mutual-aid/aid-completion.service.js";
import {
  getAidAgreement,
  createAidAgreement,
  confirmAidAgreement,
} from "../mutual-aid/aid-agreement.service.js";
import {getMessengerAidContext} from './messenger-aid-context.service.js';
import {getMessengerMute,setMessengerMute,reportMessengerMessage,getMessengerPin,setMessengerPin} from './messenger-safety.service.js';
import {getMessengerPreference,setMessengerPreference} from './messenger-preferences.service.js';
import {getMessengerReadState,markMessengerRead,searchMessengerMessages} from './messenger-reading.service.js';
// MSG.08 â€” Runtime HTTP boundary. Never mount the Phase 11 test router here.
import type { Router, RequestHandler } from 'express';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { getCommunityActor,requireAuthentication } from '../../middlewares/authentication.middleware.js';
import {communityRateLimits} from '../../middlewares/community-rate-limit.middleware.js';
import { requirePermission } from '../../middlewares/authorization.middleware.js';
import { communityEmptyBodySchema } from '../community/community.validator.js';
import { requireMessengerEnabled, startDirectConversation, getDirectConversation, listDirectConversations, listMessengerInbox } from './messenger-conversation.service.js';
import { listMessengerMessages, sendMessengerText } from './messenger-message.service.js';

import {changeMessengerSocial} from './messenger-message-social.service.js';
import {changeMessengerMessage} from './messenger-message-actions.service.js';

const runtimeGate: RequestHandler = (_req,res,next) => {
  res.setHeader('Cache-Control','private, no-store');
  res.vary('Authorization');
  try { requireMessengerEnabled(); } catch (error) { next(error); return; }
  next();
};

export function registerMessengerRoutes(router: Router): void {

  if(messengerReportReviewEnabled()){
    const review=()=>[...communityReadMiddleware('read','required'),requirePermission('message.review_report')];
    router.get('/admin/messenger/reports',...review(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.params);const {listMessengerReports}=await import('./messenger-report-review.service.js');res.json(await listMessengerReports(getCommunityActor(req),req.query));}catch(e){next(e);}});
    router.get('/admin/messenger/reports/:reportId',...review(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {getMessengerReport}=await import('./messenger-report-review.service.js');res.json(await getMessengerReport(getCommunityActor(req),req.params));}catch(e){next(e);}});
    router.post('/admin/messenger/reports/:reportId/decision',...communityWriteMiddleware('moderation','json'),requirePermission('message.review_report'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {decideMessengerReport}=await import('./messenger-report-review.service.js');res.json(await decideMessengerReport(getCommunityActor(req),req.params,req.body));}catch(e){next(e);}});
  }

  // PROD-02.10B
  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_MESSENGER_READ_ENABLED !== "true" ||
      process.env.PROD_MESSENGER_TRANSACTION_ENABLED !== "true" ||
      process.env.MESSENGER_ENABLED !== "true" ||
      process.env.FRIENDSHIP_ENABLED !== "true"
    ) return;

    const productionReadGate: RequestHandler =
      (_req, res, next) => {

        res.setHeader(
          "Cache-Control",
          "private, no-store"
        );

        res.vary("Authorization");

        try {

          requireMessengerReadEnabled();

          next();

        } catch (error) {

          next(error);
        }
      };

    const productionRead = () => [
      productionReadGate,

      ...communityReadMiddleware(
        "messengerRead",
        "required"
      ),

      requirePermission("message.use")
    ];

        // FIX-PROD-06.01-HISTORY
    router.get(
      "/messenger/conversations/:conversationId/aid-completion-history",
      ...productionRead(),
      async (req, res, next) => {
        try {
          communityEmptyBodySchema.parse(req.query);

          const {listAidCompletionHistory} = await import(
            "../mutual-aid/aid-completion.history.js"
          );

          res.json(await listAidCompletionHistory(
            getCommunityActor(req),
            req.params
          ));
        } catch (error) {
          next(error);
        }
      }
    );

    router.get(
      "/messenger/inbox",
      ...productionRead(),
      async (req, res, next) => {

        try {

          communityEmptyBodySchema.parse(req.params);

          res.json(
            await listMessengerInbox(
              getCommunityActor(req),
              req.query
            )
          );

        } catch (error) {

          next(error);
        }
      }
    );

    router.get(
      "/messenger/conversations",
      ...productionRead(),
      async (req, res, next) => {

        try {

          communityEmptyBodySchema.parse(req.params);

          res.json(
            await listDirectConversations(
              getCommunityActor(req),
              req.query
            )
          );

        } catch (error) {

          next(error);
        }
      }
    );

    router.get(
      "/messenger/conversations/:conversationId",
      ...productionRead(),
      async (req, res, next) => {

        try {

          communityEmptyBodySchema.parse(req.query);

          res.json(
            await getDirectConversation(
              getCommunityActor(req),
              req.params
            )
          );

        } catch (error) {

          next(error);
        }
      }
    );

    router.get(
      "/messenger/conversations/:conversationId/messages",
      ...productionRead(),
      async (req, res, next) => {

        try {

          res.json(
            await listMessengerMessages(
              getCommunityActor(req),
              req.params,
              req.query
            )
          );

        } catch (error) {

          next(error);
        }
      }
    );

    // PROD-03.2C.2C - Conversation settings reads
    router.get('/messenger/conversations/:conversationId/read-state',...productionRead(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerReadState(getCommunityActor(req),req.params));}catch(error){next(error);}});
    router.get('/messenger/conversations/:conversationId/search',...productionRead(),async(req,res,next)=>{try{res.json(await searchMessengerMessages(getCommunityActor(req),req.params,req.query));}catch(error){next(error);}});
    router.get('/messenger/conversations/:conversationId/preferences',...productionRead(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerPreference(getCommunityActor(req),req.params));}catch(error){next(error);}});
    router.get('/messenger/conversations/:conversationId/mute',...productionRead(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerMute(getCommunityActor(req),req.params));}catch(error){next(error);}});
    router.get('/messenger/conversations/:conversationId/pin',...productionRead(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerPin(getCommunityActor(req),req.params));}catch(error){next(error);}});

    // PROD-03.2C.2
    // Mount only reviewed direct conversation operations.

    if(process.env.PROD_MESSENGER_WRITE_ENABLED==="true"){

      const directWriteGate:RequestHandler=(_req,res,next)=>{
        res.setHeader("Cache-Control","private, no-store");
        res.vary("Authorization");

        try{
          requireMessengerDirectWriteEnabled();
          next();
        }catch(error){
          next(error);
        }
      };

      const directWrite=(
        group:"messengerStart"|"messengerSend"
      )=>[
        directWriteGate,
        ...communityWriteMiddleware(group,"json"),
        requirePermission("message.use")
      ];

      router.post(
        "/messenger/conversations/direct",
        ...directWrite("messengerStart"),
        async(req,res,next)=>{
          try{
            communityEmptyBodySchema.parse(req.params);
            communityEmptyBodySchema.parse(req.query);

            const result=await startDirectConversation(
              getCommunityActor(req),req.body
            );

            res.status(result.created?201:200).json(result);
          }catch(error){
            next(error);
          }
        }
      );

      router.post(
        "/messenger/conversations/:conversationId/messages",
        ...directWrite("messengerSend"),
        async(req,res,next)=>{
          try{
            communityEmptyBodySchema.parse(req.query);

            const result=await sendMessengerText(
              getCommunityActor(req),req.params,req.body
            );

            res.status(201).json(result);
          }catch(error){
            next(error);
          }
        }
      );

      // PROD-03.2C.2B
      router.post(
        "/messenger/conversations/:conversationId/messages/:messageId/actions",
        ...directWrite("messengerSend"),
        async(req,res,next)=>{
          try{
            communityEmptyBodySchema.parse(req.query);

            res.json(
              await changeMessengerMessage(
                getCommunityActor(req),
                req.params,
                req.body
              )
            );
          }catch(error){
            next(error);
          }
        }
      );

      router.post(
        "/messenger/conversations/:conversationId/messages/:messageId/social",
        ...directWrite("messengerSend"),
        async(req,res,next)=>{
          try{
            communityEmptyBodySchema.parse(req.query);

            res.json(
              await changeMessengerSocial(
                getCommunityActor(req),
                req.params,
                req.body
              )
            );
          }catch(error){
            next(error);
          }
        }
      );

      // PROD-03.2C.2C - Protected personal writes
      router.post('/messenger/conversations/:conversationId/read-state',...directWrite("messengerSend"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await markMessengerRead(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
      router.post('/messenger/conversations/:conversationId/preferences',...directWrite("messengerSend"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await setMessengerPreference(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
      router.post('/messenger/conversations/:conversationId/mute',...directWrite("messengerSend"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await setMessengerMute(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
      router.post('/messenger/conversations/:conversationId/pin',...directWrite("messengerSend"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await setMessengerPin(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
      router.post('/messenger/conversations/:conversationId/messages/:messageId/report',...directWrite("messengerSend"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const r=await reportMessengerMessage(getCommunityActor(req),req.params,req.body);res.status(r.created?201:200).json(r);}catch(error){next(error);}});
    }

    // Unreviewed legacy writes, group, attachments and
    // request-consent mutation routes remain closed.

    return;
  }


  if (process.env.MESSENGER_ENABLED !== 'true' || process.env.FRIENDSHIP_ENABLED !== 'true' ||
      !['development','test'].includes(process.env.NODE_ENV ?? '')) return;
  const read = () => [runtimeGate,...communityReadMiddleware('messengerRead','required'),requirePermission('message.use')];

  router.get(
    "/messenger/conversations/:conversationId/aid-completion-history",

    ...read(),

    async(req,res,next)=>{

      try{

        communityEmptyBodySchema.parse(req.query);

        const {listAidCompletionHistory} =
          await import(
            "../mutual-aid/aid-completion.history.js"
          );

        res.json(
          await listAidCompletionHistory(
            getCommunityActor(req),
            req.params
          )
        );

      }catch(error){

        next(error);
      }
    }
  );


  const write = (group: 'messengerStart' | 'messengerSend') => [runtimeGate,...communityWriteMiddleware(group,'json'),requirePermission('message.use')];

  // MA10.4.2 — Completion write endpoints.

  const completionWritePath =
    "/messenger/conversations/:conversationId/aid-agreements/:kind/:registrationId/completion";

  router.post(
    completionWritePath + "/rounds",

    ...write("messengerSend"),

    async (req,res,next) => {

      try {

        communityEmptyBodySchema.parse(
          req.query
        );

        const {
          createAidCompletionRound
        } = await import(
          "../mutual-aid/aid-completion.write-service.js"
        );

        res.status(201).json(
          await createAidCompletionRound(
            getCommunityActor(req),

            req.params,

            req.body,
          )
        );

      } catch (error) {

        next(error);
      }
    },
  );

  router.post(
    completionWritePath + "/rounds/:roundId/retry",

    ...write("messengerSend"),

    async(req,res,next)=>{

      try{

        communityEmptyBodySchema.parse(req.query);

        const {retryAidCompletionRound}=await import(
          "../mutual-aid/aid-completion.write-service.js"
        );

        res.json(
          await retryAidCompletionRound(
            getCommunityActor(req),
            req.params,
            req.body
          )
        );

      }catch(error){
        next(error);
      }
    }
  );

  router.post(
    completionWritePath + "/rounds/:roundId/report",

    ...write("messengerSend"),

    async (req,res,next) => {

      try {

        communityEmptyBodySchema.parse(
          req.query
        );

        const {
          reportAidCompletionRound
        } = await import(
          "../mutual-aid/aid-completion.write-service.js"
        );

        res.json(
          await reportAidCompletionRound(
            getCommunityActor(req),

            req.params,

            req.body,
          )
        );

      } catch (error) {

        next(error);
      }
    },
  );


  if(process.env.MESSENGER_GROUP_ENABLED==='true'){
    router.get('/messenger/groups',...read(),async(req,res,next)=>{try{const {listGroupChats}=await import('./messenger-group.service.js');res.json(await listGroupChats(getCommunityActor(req),req.query));}catch(e){next(e);}});
    router.post('/messenger/groups',...write('messengerStart'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {createGroupChat}=await import('./messenger-group.service.js');res.status(201).json(await createGroupChat(getCommunityActor(req),req.body));}catch(e){next(e);}});
    router.get('/messenger/groups/:groupId',...read(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {getGroupChat}=await import('./messenger-group.service.js');res.json(await getGroupChat(getCommunityActor(req),req.params));}catch(e){next(e);}});
    router.get('/messenger/groups/:groupId/messages',...read(),async(req,res,next)=>{try{const {listGroupMessages}=await import('./messenger-group.service.js');res.json(await listGroupMessages(getCommunityActor(req),req.params,req.query));}catch(e){next(e);}});
    router.post('/messenger/groups/:groupId/messages',...write('messengerSend'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {sendGroupMessage}=await import('./messenger-group.service.js');res.status(201).json(await sendGroupMessage(getCommunityActor(req),req.params,req.body));}catch(e){next(e);}});
    router.post('/messenger/groups/:groupId/manage',...write('messengerStart'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {manageGroupChat}=await import('./messenger-group.service.js');res.json(await manageGroupChat(getCommunityActor(req),req.params,req.body));}catch(e){next(e);}});
  }
  if(process.env.MESSENGER_REQUESTS_ENABLED==='true'){
    router.get('/messenger/request-settings',...read(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {getRequestSettings}=await import('./messenger-request.service.js');res.json(await getRequestSettings(getCommunityActor(req)));}catch(e){next(e);}});
    router.post('/messenger/request-settings',...write('messengerStart'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {setRequestSettings}=await import('./messenger-request.service.js');res.json(await setRequestSettings(getCommunityActor(req),req.body));}catch(e){next(e);}});
    router.get('/messenger/requests',...read(),async(req,res,next)=>{try{const {listMessengerRequests}=await import('./messenger-request.service.js');res.json(await listMessengerRequests(getCommunityActor(req),req.query));}catch(e){next(e);}});
    router.post('/messenger/requests',...write('messengerStart'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {requestMessengerChat}=await import('./messenger-request.service.js');res.json(await requestMessengerChat(getCommunityActor(req),req.body));}catch(e){next(e);}});
    router.post('/messenger/requests/:conversationId/respond',...write('messengerStart'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const {respondMessengerRequest}=await import('./messenger-request.service.js');res.json(await respondMessengerRequest(getCommunityActor(req),req.params,req.body));}catch(e){next(e);}});
  }
  if(process.env.MESSENGER_MEDIA_ENABLED==='true'){
    // Keep parser, storage and decoder lazy; enabling text chat never loads them.
    router.post('/messenger/conversations/:conversationId/attachments',runtimeGate,
      (_req,res,next)=>{res.setHeader('Connection','close');next();},communityRateLimits.mediaUpload.ip,requireAuthentication,communityRateLimits.mediaUpload.account,requirePermission('message.use'),
      async(req,res,next)=>{try{const {uploadMessengerAttachment}=await import('./messenger-media.routes.js');await uploadMessengerAttachment(req,res,next);}catch(e){next(e);}});
  }
  router.get('/messenger/conversations/:conversationId/messages/:messageId/attachments/:mediaId',...read(),async(req,res,next)=>{
    try{communityEmptyBodySchema.parse(req.query);const {getMessengerAttachment}=await import('./messenger-media.service.js');const file=await getMessengerAttachment(getCommunityActor(req),req.params);res.setHeader('Content-Type',file.mime);res.setHeader('Content-Length',file.bytes.length);res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16)));res.send(file.bytes);}catch(error){next(error);}
  });
  router.get('/messenger/inbox',...read(),async(req,res,next)=>{
    try { communityEmptyBodySchema.parse(req.params); res.json(await listMessengerInbox(getCommunityActor(req),req.query)); }
    catch(error) { next(error); }
  });
  router.get('/messenger/conversations',...read(),async(req,res,next)=>{
    try { communityEmptyBodySchema.parse(req.params); res.json(await listDirectConversations(getCommunityActor(req),req.query)); }
    catch(error) { next(error); }
  });
  router.post('/messenger/conversations/direct',...write('messengerStart'),async(req,res,next)=>{
    try {
      communityEmptyBodySchema.parse(req.params); communityEmptyBodySchema.parse(req.query);
      const result = await startDirectConversation(getCommunityActor(req),req.body);
      res.status(result.created ? 201 : 200).json(result);
    } catch(error) { next(error); }
  });
  router.get('/messenger/conversations/:conversationId',...read(),async(req,res,next)=>{
    try { communityEmptyBodySchema.parse(req.query); res.json(await getDirectConversation(getCommunityActor(req),req.params)); }
    catch(error) { next(error); }
  });

  router.get(
   '/messenger/conversations/:conversationId/aid-context',
   ...read(),
   async(req,res,next)=>{
    try{
     communityEmptyBodySchema.parse(req.query);

     res.json(
      await getMessengerAidContext(
       getCommunityActor(req),
       req.params
      )
     );
    }catch(error){
     next(error);
    }
   }
  );

  // MA09.3.4 - Aid Agreements


  // MA10.4.1 - Completion read API.
  // Write routes remain disabled.

  router.get(
    "/messenger/conversations/:conversationId/aid-agreements/:kind/:registrationId/completion",

    ...read(),

    async (req, res, next) => {
      try {

        communityEmptyBodySchema.parse(
          req.query,
        );

        const result =
          await getAidCompletion(
            getCommunityActor(req),
            req.params,
          );

        res.json(result);

      } catch (error) {
        next(error);
      }
    },
  );

  const agreementPath =
    "/messenger/conversations/:conversationId/aid-agreements/:kind/:registrationId";

  router.get(
    agreementPath,
    ...read(),
    async (req, res, next) => {
      try {
        communityEmptyBodySchema.parse(req.query);

        const result = await getAidAgreement(
          getCommunityActor(req),
          req.params,
        );

        res.json(result);
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    agreementPath,
    ...write("messengerSend"),
    async (req, res, next) => {
      try {
        communityEmptyBodySchema.parse(req.query);

        const result = await createAidAgreement(
          getCommunityActor(req),
          req.params,
          req.body,
        );

        res.json(result);
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    agreementPath + "/confirm",
    ...write("messengerSend"),
    async (req, res, next) => {
      try {
        communityEmptyBodySchema.parse(req.query);

        const result = await confirmAidAgreement(
          getCommunityActor(req),
          req.params,
          req.body,
        );

        res.json(result);
      } catch (error) {
        next(error);
      }
    },
  );

router.get('/messenger/conversations/:conversationId/messages',...read(),async(req,res,next)=>{
    try { res.json(await listMessengerMessages(getCommunityActor(req),req.params,req.query)); }
    catch(error) { next(error); }
  });
  router.post('/messenger/conversations/:conversationId/messages',...write('messengerSend'),async(req,res,next)=>{
    try { communityEmptyBodySchema.parse(req.query); res.status(201).json(await sendMessengerText(getCommunityActor(req),req.params,req.body)); }
    catch(error) { next(error); }
  });
  router.post('/messenger/conversations/:conversationId/messages/:messageId/social',...write('messengerSend'),async(req,res,next)=>{
    try { communityEmptyBodySchema.parse(req.query); res.json(await changeMessengerSocial(getCommunityActor(req),req.params,req.body)); }
    catch(error) { next(error); }
  });
  router.post('/messenger/conversations/:conversationId/messages/:messageId/actions',...write('messengerSend'),async(req,res,next)=>{
    try { communityEmptyBodySchema.parse(req.query); res.json(await changeMessengerMessage(getCommunityActor(req),req.params,req.body)); }
    catch(error) { next(error); }
  });
  router.get('/messenger/conversations/:conversationId/read-state',...read(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerReadState(getCommunityActor(req),req.params));}catch(error){next(error);}});
  router.post('/messenger/conversations/:conversationId/read-state',...write('messengerSend'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await markMessengerRead(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
  router.get('/messenger/conversations/:conversationId/search',...read(),async(req,res,next)=>{try{res.json(await searchMessengerMessages(getCommunityActor(req),req.params,req.query));}catch(error){next(error);}});
  router.get('/messenger/conversations/:conversationId/preferences',...read(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerPreference(getCommunityActor(req),req.params));}catch(error){next(error);}});
  router.post('/messenger/conversations/:conversationId/preferences',...write('messengerSend'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await setMessengerPreference(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
  router.get('/messenger/conversations/:conversationId/mute',...read(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerMute(getCommunityActor(req),req.params));}catch(error){next(error);}});
  router.post('/messenger/conversations/:conversationId/mute',...write('messengerSend'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await setMessengerMute(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
  router.post('/messenger/conversations/:conversationId/messages/:messageId/report',...write('messengerSend'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const r=await reportMessengerMessage(getCommunityActor(req),req.params,req.body);res.status(r.created?201:200).json(r);}catch(error){next(error);}});
  router.get('/messenger/conversations/:conversationId/pin',...read(),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await getMessengerPin(getCommunityActor(req),req.params));}catch(error){next(error);}});
  router.post('/messenger/conversations/:conversationId/pin',...write('messengerSend'),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await setMessengerPin(getCommunityActor(req),req.params,req.body));}catch(error){next(error);}});
}
