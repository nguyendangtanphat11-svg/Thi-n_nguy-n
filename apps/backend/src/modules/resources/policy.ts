import {CommunityError} from '../../errors/community.error.js';
import {quantityToMillis,millisToQuantity} from '../mutual-aid/quantity.js';
export const state={pending:'PENDING',available:'AVAILABLE',cancelled:'CANCELLED',rejected:'REJECTED'} as const;
export function quantityChange(total:string,reserved:string,delivered:string,delta:bigint) {
  const next=quantityToMillis(reserved)+delta;
  const free=quantityToMillis(total)-next-quantityToMillis(delivered);
  if(next<0n||free<0n)throw new CommunityError('CONFLICT');
  return {reserved:millisToQuantity(next),available:millisToQuantity(free)};
}
export function owner(actor:bigint,donor:bigint) {
  if(actor!==donor)throw new CommunityError('NOT_FOUND');
}

export const RESOURCE_NEW_LIMIT=5;
export const RESOURCE_OPEN_LIMIT=3;
export const RESOURCE_WINDOW_MS=24*60*60*1000;

// PROD-02.9B
export function resourceDirectPublishEnabled() {

  if (process.env.NODE_ENV === "production") {
    return (
      process.env.RESOURCE_MANAGEMENT_ENABLED === "true" &&
      process.env.RESOURCE_DIRECT_PUBLISH_ENABLED === "true" &&
      process.env.PROD_RESOURCE_READ_ENABLED === "true" &&
      process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
      process.env.PROD_RESOURCE_PUBLICATION_ENABLED === "true"
    );
  }

  return (
    ["development", "test"].includes(
      process.env.NODE_ENV ?? ""
    ) &&
    process.env.RESOURCE_MANAGEMENT_ENABLED === "true" &&
    process.env.RESOURCE_DIRECT_PUBLISH_ENABLED === "true"
  );
}

export function resourceMultiItemConfigured() {
  return process.env.MUTUAL_AID_WHOLE_PACKAGE_ENABLED === 'true' &&
    process.env.RESOURCE_MULTI_ITEM_ENABLED === 'true';
}
