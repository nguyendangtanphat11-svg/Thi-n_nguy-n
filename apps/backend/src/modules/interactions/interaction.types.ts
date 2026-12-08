// COMMUNITY CONNECT V1.2 — D08.2
import type { INTERACTION_ACTION } from "./interaction.constants.js";
export type InteractionAction = (typeof INTERACTION_ACTION)[keyof typeof INTERACTION_ACTION];
