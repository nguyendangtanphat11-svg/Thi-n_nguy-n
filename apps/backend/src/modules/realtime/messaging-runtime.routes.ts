import {getAuthenticatedPrincipal} from '../../middlewares/authentication.middleware.js';
import {requirePermission} from '../../middlewares/authorization.middleware.js';
import {communityReadMiddleware} from '../../middlewares/community-http.middleware.js';
import {isAdvancedApiId} from '../advanced/advanced-validation.rules.js';
import {createTemplateHistory} from './messaging-runtime.history.js';
import {createCommunityRouter} from '../community/community-router.js';
import {createConversationTestRouter} from '../conversations/conversation.routes.js';
import {createMessageTestRouter} from '../messages/message.routes.js';
import {createConversationPrismaTestRunnerFactory} from '../conversations/conversation-prisma-test.adapter.js';
import {createMessagePrismaTestRunnerFactory} from '../messages/message-prisma-test.adapter.js';
import {currentMessagingManifest,createMessagingFixtureSource} from './messaging-runtime.source.js';
export function createMessagingRuntimeRouter(){
 return createCommunityRouter(router=>{
  const m=currentMessagingManifest();if(!m)return;
  const source=createMessagingFixtureSource(m);
  const bind=createConversationPrismaTestRunnerFactory(source);
  router.get('/me/conversations/:conversationId/template-history',...communityReadMiddleware('read','required'),requirePermission('message.use'),async(req,res)=>{
   res.setHeader('Cache-Control','no-store');res.vary('Authorization');
   const cid=req.params.conversationId;const cursor=req.query.cursor;
   if(!isAdvancedApiId(cid)||(cursor!==undefined&&!isAdvancedApiId(cursor))||Object.keys(req.query).some(k=>k!=='cursor')){res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Dữ liệu không hợp lệ.'}});return;}
   try{if(!currentMessagingManifest()||cid!==m.conversationId)throw Error();const result=await createTemplateHistory(bind(getAuthenticatedPrincipal(req)).read)(cid,typeof cursor==='string'?cursor:null);res.json(result);}catch{res.status(404).json({error:{code:'NOT_FOUND',message:'Không tìm thấy hội thoại kiểm thử.'}});}
  });
  router.use(createConversationTestRouter(bind));
  router.use(createMessageTestRouter(createMessagePrismaTestRunnerFactory(source)));
 });
}
