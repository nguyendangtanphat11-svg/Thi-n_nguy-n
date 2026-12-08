// 11.5.4 — contract for a local synthetic invalidation after a successful
// transaction. No insertNotification(), recipient lookup or persistent delivery.
import { messagingRealtimeTestEnabled, MESSAGING_TEST_EVENT } from './messaging-test-session.js';
export const MESSAGE_TEST_MUTATIONS=Object.freeze(['SEND','REPLY','EDIT','DELETE'] as const);
export type MessageTestMutation=typeof MESSAGE_TEST_MUTATIONS[number];
// This helper may only be called from an isolated server test after a committed
// transaction and a fresh authorized preview read. It never broadcasts itself.
export function getSyntheticMessageInvalidation(operation:unknown,committed:unknown,authorizedPreview:unknown):typeof MESSAGING_TEST_EVENT|null{
 if(!messagingRealtimeTestEnabled()||committed!==true||authorizedPreview!==true||!MESSAGE_TEST_MUTATIONS.some(x=>x===operation))return null;
 return MESSAGING_TEST_EVENT;
}
