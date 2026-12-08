import {request,isId} from "../community/workspace-api";

export type TermItem = {
  itemId:string;
  name:string;
  unit:string;
  quantity:string;
};

export type CompletionTarget = {
  conversationId:string;
  registrationId:string;
  sourceId:string;
  agreementId:string;
  termsHash:string;
  kind:"SUPPORT"|"RESOURCE";
  isOwner:boolean;
};

export type CompletionLine = {
  itemId:string;
  agreed:string;
  received:string;
  remaining:string;
};

export type Round = {
  id:string;
  roundNo:number;
  version:number;
  status:string;
  myReported:boolean;
  peerReported:boolean;
  createdAt:string;
  closedAt:string|null;
};

type DisputeRetry={
  myConsent:boolean;
  peerConsent:boolean;
  canRequest:boolean;
};

export type CompletionView = {
  disputeRetry:DisputeRetry|null;
  mode:"ITEM_LINES"|"WHOLE_PACKAGE";
  completed:boolean;
  items:CompletionLine[];
  activeRound:Round|null;
  history:Round[];
  nextRoundNo:number|null;
  totalRounds:number;
  hasMoreHistory:boolean;
  writeEnabled:boolean;
  canOpenRound:boolean;
  canSubmitReport:boolean;
};

const object = (
  v:unknown
):v is Record<string,unknown> =>
  !!v && typeof v==="object" && !Array.isArray(v);

const uint = (v:unknown):v is number =>
  typeof v==="number" &&
  Number.isInteger(v) &&
  v>=1 && v<=4294967295;

export function millis(v:unknown):bigint|null {
  if(typeof v!=="string" ||
    !/^(0|[1-9][0-9]{0,8})(?:\.[0-9]{1,3})?$/.test(v)){
    return null;
  }

  const [whole,fraction=""]=v.split(".");

  return BigInt(whole??"0")*1000n+
    BigInt(fraction.padEnd(3,"0"));
}

function validRound(v:unknown):v is Round {
  return object(v) &&
    isId(v.id) &&
    uint(v.roundNo) &&
    uint(v.version) &&
    typeof v.status==="string" &&
    [
      "WAITING","DISPUTED","NO_RECEIPT",
      "APPLIED_PARTIAL","APPLIED_FULL","VOID"
    ].includes(v.status) &&
    typeof v.myReported==="boolean" &&
    typeof v.peerReported==="boolean" &&
    typeof v.createdAt==="string" &&
    Number.isFinite(Date.parse(v.createdAt)) &&
    (
      v.closedAt===null ||
      typeof v.closedAt==="string" &&
      Number.isFinite(Date.parse(v.closedAt))
    );
}

function validLine(v:unknown):v is CompletionLine {
  if(!object(v)||!isId(v.itemId))return false;

  const agreed=millis(v.agreed);
  const received=millis(v.received);
  const remaining=millis(v.remaining);

  return agreed!==null &&
    agreed>0n &&
    received!==null &&
    remaining!==null &&
    received+remaining===agreed;
}

function invalid():never {
  throw new Error("INVALID_COMPLETION_RESPONSE");
}

function endpoint(target:CompletionTarget):string {
  if(
    !isId(target.conversationId) ||
    !isId(target.registrationId)
  ) return invalid();

  return "/messenger/conversations/"+
    target.conversationId+
    "/aid-agreements/"+target.kind+
    "/"+target.registrationId+
    "/completion";
}

function parse(
  v:unknown,
  target:CompletionTarget,
  terms:readonly TermItem[]
):CompletionView {

  if(
    !object(v) ||
    v.agreementId!==target.agreementId ||
    v.conversationId!==target.conversationId ||
    v.registrationId!==target.registrationId ||
    v.sourceId!==target.sourceId ||
    v.kind!==target.kind ||
    v.termsHash!==target.termsHash ||
    v.agreementStatus!=="AGREED" ||
    v.role!==(target.isOwner?"OWNER":"APPLICANT") ||
    (v.mode!=="ITEM_LINES"&&v.mode!=="WHOLE_PACKAGE") ||
    typeof v.completed!=="boolean" ||
    !Array.isArray(v.items) ||
    v.items.length!==terms.length ||
    v.items.length<1 ||
    v.items.length>50 ||
    !v.items.every(validLine) ||
    !(v.activeRound===null||validRound(v.activeRound)) ||
    !Array.isArray(v.history) ||
    v.history.length>20 ||
    !v.history.every(validRound) ||
    !(v.nextRoundNo===null||uint(v.nextRoundNo)) ||
    typeof v.totalRounds!=="number" ||
    !Number.isSafeInteger(v.totalRounds) ||
    v.totalRounds<0 ||
    typeof v.hasMoreHistory!=="boolean" ||
    typeof v.writeEnabled!=="boolean" ||
    typeof v.canOpenRound!=="boolean" ||
    typeof v.canSubmitReport!=="boolean"
  ) return invalid();

  const ids=new Set(v.items.map(line=>line.itemId));

  if(ids.size!==v.items.length)return invalid();

  for(const term of terms){
    const line=v.items.find(x=>x.itemId===term.itemId);

    if(!line ||
      millis(line.agreed)!==millis(term.quantity)
    )return invalid();
  }

  const round=v.activeRound;

  const retry=v.disputeRetry;

  if(retry!==null&&(
    !object(retry)||
    typeof retry.myConsent!=="boolean"||
    typeof retry.peerConsent!=="boolean"||
    typeof retry.canRequest!=="boolean"||
    round?.status!=="DISPUTED"||
    (retry.myConsent&&retry.canRequest)||
    (!v.writeEnabled&&retry.canRequest)
  ))return invalid();

  if(round?.status==="DISPUTED"&&retry===null)
    return invalid();

  if(
    round &&
    !["WAITING","DISPUTED"].includes(round.status)
  )return invalid();

  if(
    v.completed!==v.items.every(x=>millis(x.remaining)===0n) ||
    (v.completed&&round!==null) ||
    (!v.writeEnabled&&(v.canOpenRound||v.canSubmitReport)) ||
    (v.canOpenRound&&(round!==null||v.completed||v.nextRoundNo===null)) ||
    (v.canSubmitReport&&(
      !round||round.status!=="WAITING"||
      round.myReported||v.completed
    ))
  )return invalid();

  return {
    mode:v.mode,
    completed:v.completed,
    disputeRetry:retry as DisputeRetry|null,
    items:v.items,
    activeRound:round,
    history:v.history,
    nextRoundNo:v.nextRoundNo,
    totalRounds:v.totalRounds,
    hasMoreHistory:v.hasMoreHistory,
    writeEnabled:v.writeEnabled,
    canOpenRound:v.canOpenRound,
    canSubmitReport:v.canSubmitReport
  };
}

export const completionApi={

  async retry(
    scope:string,
    target:CompletionTarget,
    round:Round,
    signal:AbortSignal
  ){

    if(!isId(round.id))return invalid();

    await request(
      endpoint(target)+"/rounds/"+round.id+"/retry",
      scope,
      "POST",
      {
        expectedTermsHash:target.termsHash,
        expectedVersion:round.version
      },
      signal
    );
  },

  async read(
    scope:string,
    target:CompletionTarget,
    terms:readonly TermItem[],
    signal:AbortSignal
  ){
    return parse(
      await request(endpoint(target),scope,"GET",undefined,signal),
      target,
      terms
    );
  },

  async open(
    scope:string,
    target:CompletionTarget,
    nextRoundNo:number,
    signal:AbortSignal
  ){
    await request(
      endpoint(target)+"/rounds",
      scope,
      "POST",
      {
        expectedTermsHash:target.termsHash,
        expectedRoundNo:nextRoundNo
      },
      signal
    );
  },

  async report(
    scope:string,
    target:CompletionTarget,
    round:Round,
    items:{itemId:string;quantity:string}[],
    signal:AbortSignal
  ){
    if(!isId(round.id))return invalid();

    await request(
      endpoint(target)+"/rounds/"+round.id+"/report",
      scope,
      "POST",
      {
        expectedTermsHash:target.termsHash,
        expectedVersion:round.version,
        items
      },
      signal
    );
  }
};