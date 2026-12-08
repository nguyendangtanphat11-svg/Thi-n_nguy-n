// Terminal decisions cannot be reopened. A report decision is NOT a content moderation action.
export function reportTransition(from:string,to:string):boolean{
 return from==="PENDING"&&["IN_REVIEW","RESOLVED","DISMISSED"].includes(to)||from==="IN_REVIEW"&&["RESOLVED","DISMISSED"].includes(to);
}
