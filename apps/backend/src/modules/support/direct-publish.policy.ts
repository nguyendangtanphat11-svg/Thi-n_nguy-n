export const SUPPORT_NEW_LIMIT = process.env.NODE_ENV === 'development' ? 100 : 5;
export const SUPPORT_OPEN_LIMIT = process.env.NODE_ENV === 'development' ? 50 : 3;
export const SUPPORT_WINDOW_MS = 24 * 60 * 60 * 1000;
// PROD-02.9B
export function directPublishEnabled() {

  if (process.env.NODE_ENV === "production") {
    return (
      process.env.SUPPORT_MANAGEMENT_ENABLED === "true" &&
      process.env.SUPPORT_DIRECT_PUBLISH_ENABLED === "true" &&
      process.env.PROD_SUPPORT_PUBLICATION_ENABLED === "true"
    );
  }

  return process.env.SUPPORT_DIRECT_PUBLISH_ENABLED === "true";
}
export function mayCreateSupport(count:number){return Number.isInteger(count)&&count>=0&&count<SUPPORT_NEW_LIMIT;}
export function mayPublishSupport(status:string,open:number,items:number){return status==='PENDING'&&Number.isInteger(open)&&open>=0&&open<SUPPORT_OPEN_LIMIT&&Number.isInteger(items)&&items>0&&items<=50;}
