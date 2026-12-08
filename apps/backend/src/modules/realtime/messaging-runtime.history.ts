// Only the three exact synthetic templates may leave the isolated test database.
import type {ConversationReadRunner} from '../conversations/conversation-query.service.js';
import {createMessageQueryService} from '../messages/message-query.service.js';
import {TEST_MESSAGE_TEXTS} from '../messages/message-write.service.js';
export function allowedTemplate(value:unknown):string|null{return TEST_MESSAGE_TEXTS.find(t=>t===value)??null;}
export function createTemplateHistory(runner:ConversationReadRunner){return async(cid:string,cursor:string|null)=>runner.withAuthorizedRead(async c=>{
 const page=await createMessageQueryService({withAuthorizedRead:work=>work(c)}).list(cid,{limit:20,cursor});
 const items=[];
 for(const row of page.items){let content:string|null=null;if(!row.deleted){const rows=await c.tx.$queryRaw<{content:string|null}[]>`SELECT CASE WHEN BINARY content IN (${TEST_MESSAGE_TEXTS[0]},${TEST_MESSAGE_TEXTS[1]},${TEST_MESSAGE_TEXTS[2]}) THEN content ELSE NULL END AS content FROM messages WHERE id=${BigInt(row.id)} AND conversation_id=${BigInt(cid)} AND message_type='TEXT' AND deleted_at IS NULL LIMIT 2`;if(rows.length!==1)throw Error('Message query unavailable');content=allowedTemplate(rows[0]?.content);}
 items.push({id:row.id,own:row.own,createdAt:row.createdAt,editedAt:row.editedAt,deleted:row.deleted,content});}
 return {items,nextCursor:page.nextCursor};
 });}
