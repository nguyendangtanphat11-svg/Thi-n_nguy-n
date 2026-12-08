import { projectPostControls } from "./group-post-controls.service.js";
import { loadGroupMemberIdentities } from "./group-member-identity.service.js";
import { recordGroupNotification } from "../notifications/group-notification.service.js";
import { parseCreatePost } from "../posts/post.validator.js";
import { prepareGroupPostMedia, attachNewGroupPostMedia, listGroupPostMedia, editGroupPost } from "./group-post-media.service.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema, communityPageQuerySchema } from "../community/community.validator.js";
import { requireGroupPostAccess, withGroupPostTransaction } from "./group-post.authorization.js";
import { groupAccess } from "./group.authorization.js";
import { groupPostRepository as repo } from "./group-post.repository.js";
import { toGroupPostDto, toGroupPostPageDto } from "./group-post.dto.js";
import type { GroupPostDto, GroupPostPageDto } from "./group-post.dto.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";

function parseId(value: unknown): bigint { return BigInt(communityIdSchema.parse(value)); }
function parsePage(input: unknown) { return communityPageQuerySchema.parse(input); }
async function execute<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (error: unknown) { throw mapPostDatabaseError(error); }
}
export const groupPostService = {
  create(actor: CommunityActor, groupInput: unknown, input: unknown): Promise<GroupPostDto> {
    return execute(async () => {
      const groupId = parseId(groupInput);
      requirePostWriteEnabled();
      const data = parseCreatePost(input);
      const ids = data.mediaIds ?? [];
      const prepared = await prepareGroupPostMedia(actor, groupId, ids);
      const textInput = {categoryId:String(data.categoryId),title:data.title,content:data.content,
        ...(data.areaId === undefined ? {} : {areaId:data.areaId === null ? null : String(data.areaId)})};
      return withGroupPostTransaction(actor, async (tx, userId) => {
        const post = await repo.createPost(tx, groupId, userId, textInput);
        await attachNewGroupPostMedia(tx, groupId, userId, post.id, ids, prepared);
        const access = await groupAccess(tx, groupId, userId);
        if (!access.active) throw new CommunityError("FORBIDDEN");
        requirePostWriteEnabled();
        const media = await listGroupPostMedia(tx, groupId, post.id, userId);
        if (post.status === "PENDING") {
          await recordGroupNotification(tx, {
            type: "GROUP_POST_PENDING", groupId, actorId: userId, postId: post.id,
          });
        }
        requirePostWriteEnabled();
        return toGroupPostDto(post, {userId, active: access.active}, media);
      });
    });
  },
  list(actor: CommunityActor, groupInput: unknown, queryInput: unknown): Promise<GroupPostPageDto> {
    return execute(async () => {
      const groupId = parseId(groupInput);
      const query = parsePage(queryInput);
      return withGroupPostTransaction(actor, async (tx, userId) => {
        const access = await groupAccess(tx, groupId, userId);
        const page = await repo.listPosts(tx, groupId, userId, query);
        const result = toGroupPostPageDto(page, {userId, active: access.active});
        const identities = await loadGroupMemberIdentities(tx, actor, userId, page.items.map(row => row.author_id));
        return {...result, items: result.items.map(row => ({...row, authorIdentity: identities.get(BigInt(row.authorId)) ?? null}))};
      });
    });
  },
  detail(actor: CommunityActor, groupInput: unknown, postInput: unknown): Promise<GroupPostDto> {
    return execute(async () => {
      const groupId = parseId(groupInput);
      const postId = parseId(postInput);
      return withGroupPostTransaction(actor, async (tx, userId) => {
        const access = await requireGroupPostAccess(tx, groupId, userId, "READ", postId);
        const post = await repo.findPost(tx, groupId, userId, postId);
        const media = await listGroupPostMedia(tx, groupId, post.id, userId);
        const identities = await loadGroupMemberIdentities(tx, actor, userId, [post.author_id]);
        return {...toGroupPostDto(post, {userId, active: access.active}, media), authorIdentity: identities.get(post.author_id) ?? null, controls: post.status==="APPROVED"?await projectPostControls(tx,groupId,post.id,access):undefined};
      });
    });
  },
  mine(actor: CommunityActor, groupInput: unknown, queryInput: unknown): Promise<GroupPostPageDto> {
    return execute(async () => {
      const groupId = parseId(groupInput);
      const query = parsePage(queryInput);
      return withGroupPostTransaction(actor, async (tx, userId) => {
        const page = await repo.listOwnPosts(tx, groupId, userId, query);
        const result = toGroupPostPageDto(page, {userId, active: true});
        const identities = await loadGroupMemberIdentities(tx, actor, userId, page.items.map(row => row.author_id));
        return {...result, items: result.items.map(row => ({...row, authorIdentity: identities.get(BigInt(row.authorId)) ?? null}))};
      });
    });
  },
  update(actor: CommunityActor, groupInput: unknown, postInput: unknown, input: unknown): Promise<GroupPostDto> {
    return execute(async () => {
      const groupId = parseId(groupInput);
      const postId = parseId(postInput);
      requirePostWriteEnabled();
      const result = await editGroupPost(actor, groupId, postId, input);
      return toGroupPostDto(result.post, {userId: result.post.author_id, active: true}, result.media);
    });
  },
  remove(actor: CommunityActor, groupInput: unknown, postInput: unknown): Promise<void> {
    return execute(async () => {
      const groupId = parseId(groupInput);
      const postId = parseId(postInput);
      requirePostWriteEnabled();
      await withGroupPostTransaction(actor, async (tx, userId) => {
        await repo.deletePost(tx, groupId, userId, postId);
        requirePostWriteEnabled();
      });
    });
  },
  pending(actor: CommunityActor, groupInput: unknown, queryInput: unknown): Promise<GroupPostPageDto> {
    return execute(async () => {
      const groupId = parseId(groupInput);
      const query = parsePage(queryInput);
      return withGroupPostTransaction(actor, async (tx, userId) => {
        const page = await repo.listPendingPosts(tx, groupId, userId, query);
        return toGroupPostPageDto(page, {userId, active: true});
      });
    });
  },
};
