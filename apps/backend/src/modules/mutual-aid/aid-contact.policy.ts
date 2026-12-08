export function contactPeer(actor:bigint,first:bigint,second:bigint,status:string):bigint|null{
 if(first===second||!['APPROVED','IN_PROGRESS'].includes(status))return null;
 return actor===first?second:actor===second?first:null;
}
