import type { GroupMemberIdentity } from './group.types';
export type GroupPostStatus = 'PENDING'|'APPROVED'|'REJECTED'|'HIDDEN';
export type GroupPostMedia = {id:string;mimeType:'image/jpeg'|'image/png'|'video/mp4';sortOrder:number};
export type GroupPostControls = {pinned:boolean;featured:boolean;commentsLocked:boolean;canPin:boolean;canFeature:boolean;canLock:boolean};
export type GroupPost = {id:string;groupId:string;authorId:string;authorIdentity?:GroupMemberIdentity|null;categoryId:string;title:string;content:string;areaId:string|null;status:GroupPostStatus;media:GroupPostMedia[];controls?:GroupPostControls;canEdit:boolean;canDelete:boolean;canInteract:boolean;createdAt:string;updatedAt:string};
export type GroupPostInput = {categoryId:string;title:string;content:string;areaId?:string|null;mediaIds?:string[]};
export type GroupComment = {id:string;postId:string;parentId:string|null;authorId:string;authorIdentity?:GroupMemberIdentity|null;content:string;createdAt:string;canEdit:boolean;canDelete:boolean};
export type GroupInteractions = {rootCommentCount:number;likeCount:number;likedByMe:boolean;savedByMe:boolean;canInteract:boolean};
export type GroupRule = {id:string;title:string;content:string;sortOrder:number};
