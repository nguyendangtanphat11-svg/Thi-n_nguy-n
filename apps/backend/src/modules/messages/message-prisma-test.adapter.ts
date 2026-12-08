// Reuse the non-ADMIN isolated runner; ADMIN review intentionally has no default
// adapter. A separate trusted review-assignment source must be implemented first.
import { createConversationPrismaTestRunnerFactory, type ReviewedConversationFixtureSource } from '../conversations/conversation-prisma-test.adapter.js';
import type { MessageTestRunnerFactory } from './message.routes.js';
import { messageHttpEnabled } from './message-http.controller.js';
export function createMessagePrismaTestRunnerFactory(source:ReviewedConversationFixtureSource):MessageTestRunnerFactory{
 if(!messageHttpEnabled())throw Error('Message test adapter disabled');
 const bind=createConversationPrismaTestRunnerFactory(source);
 return p=>{if(!messageHttpEnabled())throw Error('Message test adapter disabled');const {read,lifecycle}=bind(p);return {read,lifecycle};};
}
