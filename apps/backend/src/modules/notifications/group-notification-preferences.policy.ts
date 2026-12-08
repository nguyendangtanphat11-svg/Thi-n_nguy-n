import type { GroupNotificationType } from './group-notification.types.js';
export const notificationLevels = ['INHERIT','ALL','IMPORTANT','OFF'] as const;
export type NotificationLevel = typeof notificationLevels[number];
export function notificationPreferencesEnabled(){return process.env.GROUP_NOTIFICATION_PREFERENCES_ENABLED==='true';}
// Membership decisions, invitations, moderation outcomes and staff work queues remain important.
const social = new Set<GroupNotificationType>(['GROUP_POST_LIKED','GROUP_POST_COMMENTED','GROUP_COMMENT_REPLIED']);
const optional = new Set<GroupNotificationType>([...social,'GROUP_INVITATION_ACCEPTED','GROUP_INVITATION_REJECTED']);
export function isOptionalGroupNotification(type:GroupNotificationType){return optional.has(type);}
export function allowsGroupNotification(level:NotificationLevel,type:GroupNotificationType):boolean {
 return level==='OFF'?!optional.has(type):level==='IMPORTANT'?!social.has(type):true;
}
