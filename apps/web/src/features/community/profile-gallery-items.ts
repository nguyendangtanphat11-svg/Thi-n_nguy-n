import type { CommunityPostDto } from '@community-connect/api-contracts';
export type GalleryKind = 'photos' | 'videos';
export type GalleryItem = { key: string; postId: string; mediaId: string; title: string; createdAt: string; mimeType: string };

// API supplies newest posts first; keep post order and attachment order.
export function galleryItems(posts: readonly CommunityPostDto[], kind: GalleryKind): GalleryItem[] {
  const items = new Map<string, GalleryItem>();
  for (const post of posts) {
    for (const attachment of [...post.media].sort((a,b) => a.sortOrder - b.sortOrder)) {
      const { id, mimeType } = attachment.media;
      if (kind === 'videos' ? mimeType !== 'video/mp4' : mimeType !== 'image/jpeg' && mimeType !== 'image/png') continue;
      const key = `${post.id}:${id}`;
      if (!items.has(key)) items.set(key, {key, postId:post.id, mediaId:id, title:post.title, createdAt:post.createdAt, mimeType});
    }
  }
  return [...items.values()];
}
