// FE05.4: use the inverse followed-user relation; never accept a viewer from HTTP.
export function followingAuthorFilter(viewerId: bigint) {
  if (viewerId < 1n || viewerId > 18446744073709551615n) throw new RangeError("Invalid viewer ID");
  return {
    id: { not: viewerId },
    user_profiles: { is: { profile_visibility: "PUBLIC" as const } },
    follows_follows_followed_idTousers: { some: { follower_id: viewerId } },
  };
}
