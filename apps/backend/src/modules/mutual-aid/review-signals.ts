export function aidReviewSignals(reason:string,reportCount:number){
 const signals:('MULTIPLE_REPORTS'|'PRIORITY_REVIEW')[]=[];
 if(reportCount>=2)signals.push('MULTIPLE_REPORTS');
 if(reason==='UNSAFE_CONTENT'||reason==='FRAUD')signals.push('PRIORITY_REVIEW');
 return signals;
}
