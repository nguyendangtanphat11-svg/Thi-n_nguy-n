import type {
  GroupMemberIdentity as ModerationAuthorIdentity
} from './group.types';

import type { GroupCreateInput, GroupRole } from './group.types';
import type { GroupPostStatus, GroupRule } from './group-detail.types';
export type GroupInfoUpdate = Partial<Pick<GroupCreateInput,'name'|'description'|'categoryId'|'areaId'>>;
export type GroupSettingsUpdate = Partial<Required<Pick<GroupCreateInput,'visibility'|'joinPolicy'|'postPolicy'>>>;
export type GroupMemberList = 'members'|'join-requests'|'banned-members';
export type GroupMemberDecision = 'APPROVE'|'REJECT'|'REMOVE'|'BAN'|'UNBAN';
export type AssignableGroupRole = Exclude<GroupRole,'OWNER'>;
export type GroupRuleInput = Omit<GroupRule,'id'>;
export type ModerationRow = {authorIdentity?:ModerationAuthorIdentity|null;id:string;groupId:string;authorId:string;categoryId:string;areaId:string|null;title:string;content:string;status:GroupPostStatus;createdAt:string;updatedAt:string;canApprove:boolean;canReject:boolean;canHide:boolean};
export type DecisionAttachment = {id:string;sortOrder:number};
export type ReviewAttachment = DecisionAttachment & {mimeType:'image/jpeg'|'image/png'|'video/mp4';sha256:string};
export type ModerationDetail = ModerationRow & {authorActiveMember:boolean;decisionFingerprint:string;attachments:DecisionAttachment[];mediaVerified:false};
export type ModerationPreview = Omit<ModerationDetail,'attachments'|'mediaVerified'> & {status:'PENDING';attachments:ReviewAttachment[];mediaVerified:true;reviewFingerprint:string};
export type ApproveInput = {reviewFingerprint:string;confirm:true};
export type NegativeDecisionInput = {decisionFingerprint:string;reason:string;confirm:true};
export type ModerationResult = {id:string;groupId:string;status:'APPROVED'|'REJECTED'|'HIDDEN';mediaCount:number};
export type NegativeDecisionResult = ModerationResult & {changedMedia:number;skippedMediaCount:number};
export type ModerationComment = {id:string;postId:string;parentId:string|null;authorId:string;content:string;status:GroupPostStatus;createdAt:string;fingerprint:string;canHide:boolean;canDelete:boolean};
export type CommentDecisionInput = {action:'HIDE'|'DELETE';reason:string;fingerprint:string;confirm:true};
export type HistoryTarget = 'GROUP'|'MEMBER'|'POST'|'COMMENT'|'RULE'|'INVITATION';
export type GroupHistoryRow = {id:string;groupId:string;actorId:string;targetType:HistoryTarget;targetId:string;action:string;reason:string|null;createdAt:string};
