import type { CommunityPostListResponseDto } from "@community-connect/api-contracts";
import type { CommunityActor } from "../community/community.types.js";
import { parsePostListQuery } from "./post.validator.js";
import { readPublicFeed } from "./post-public-read.service.js";
export async function getCommunityNewsFeed(actor:CommunityActor,input:unknown):Promise<CommunityPostListResponseDto>{
  return readPublicFeed(actor,parsePostListQuery(input));
}
