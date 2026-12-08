// COMMUNITY CONNECT V1.2 — TASK 8.5.1
import type { CommunityCategoryProjection } from "../community/community.dto.js";

export interface PostCategoryRow extends CommunityCategoryProjection {
  readonly is_active: boolean;
}
