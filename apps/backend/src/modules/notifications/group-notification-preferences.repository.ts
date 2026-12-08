import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import { notificationLevels,notificationPreferencesEnabled,type NotificationLevel } from './group-notification-preferences.policy.js';
export async function readNotificationLevel(tx:Prisma.TransactionClient,gid:bigint,uid:bigint):Promise<NotificationLevel>{
 if(!notificationPreferencesEnabled())return 'INHERIT';
 const rows=await tx.$queryRaw<{notification_level:NotificationLevel}[]>`SELECT notification_level FROM group_notification_preferences WHERE group_id=${gid} AND user_id=${uid}`;
 if(rows.length>1||(rows[0]&&!notificationLevels.includes(rows[0].notification_level)))throw new CommunityError('CONFLICT');
 return rows[0]?.notification_level??'INHERIT';
}
export async function writeNotificationLevel(tx:Prisma.TransactionClient,gid:bigint,uid:bigint,level:NotificationLevel){
 await tx.$executeRaw`INSERT INTO group_notification_preferences (group_id,user_id,notification_level) VALUES (${gid},${uid},${level}) ON DUPLICATE KEY UPDATE notification_level=${level},updated_at=CURRENT_TIMESTAMP`;
}
