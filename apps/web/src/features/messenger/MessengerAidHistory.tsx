import {useEffect,useState} from "react";

import {request,isId}
  from "../community/workspace-api";

import {millis}
  from "./aid-completion-api";

import "./aid-completion.css";

type Line = {
  itemId:string;
  name:string;
  unit:string;
  agreed:string;
  received:string;
  remaining:string;
};

type Round = {
  id:string;
  roundNo:number;
  status:string;
  closedAt:string|null;
};

type History = {
  agreementId:string;
  title:string;
  kind:"SUPPORT"|"RESOURCE";
  status:"COMPLETED"|"CANCELLED";
  items:Line[];
  rounds:Round[];
  hasMoreRounds:boolean;
};

const object = (
  v:unknown
):v is Record<string,unknown> =>
  !!v && typeof v==="object" &&
  !Array.isArray(v);

function validLine(v:unknown):v is Line{

  if(
    !object(v) ||
    !isId(v.itemId) ||
    typeof v.name!=="string" ||
    typeof v.unit!=="string"
  )return false;

  const agreed=millis(v.agreed);
  const received=millis(v.received);
  const remaining=millis(v.remaining);

  return agreed!==null &&
    agreed>0n &&
    received!==null &&
    remaining!==null &&
    received+remaining===agreed;
}

function validRound(v:unknown):v is Round{

  return object(v) &&
    isId(v.id) &&
    typeof v.roundNo==="number" &&
    Number.isInteger(v.roundNo) &&
    v.roundNo>0 &&
    typeof v.status==="string" &&
    [
      "APPLIED_PARTIAL",
      "APPLIED_FULL",
      "NO_RECEIPT",
      "VOID"
    ].includes(v.status) &&
    typeof v.closedAt==="string" &&
    Number.isFinite(Date.parse(v.closedAt));
}

function validHistory(v:unknown):v is History{

  return object(v) &&
    isId(v.agreementId) &&
    typeof v.title==="string" &&
    (v.kind==="SUPPORT"||v.kind==="RESOURCE") &&
    (v.status==="COMPLETED"||v.status==="CANCELLED") &&
    Array.isArray(v.items) &&
    v.items.length>0 &&
    v.items.length<=50 &&
    v.items.every(validLine) &&
    Array.isArray(v.rounds) &&
    v.rounds.length<=20 &&
    v.rounds.every(validRound) &&
    typeof v.hasMoreRounds==="boolean";
}

const labels:Record<string,string>={
  APPLIED_PARTIAL:"Đã ghi nhận một phần",
  APPLIED_FULL:"Đã ghi nhận đầy đủ",
  NO_RECEIPT:"Chưa thực nhận",
  VOID:"Lượt xác nhận đã đóng"
};

const qty=(value:string)=>
  Number(value).toLocaleString("vi-VN",{
    maximumFractionDigits:3
  });

export function MessengerAidHistory({
  scope,id,revision
}:{
  scope:string;
  id:string;
  revision:number;
}){

  const [open,setOpen]=useState(false);
  const [loading,setLoading]=useState(false);
  const [items,setItems]=useState<History[]>([]);
  const [error,setError]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [hasMore,setHasMore]=useState(false);

  useEffect(()=>{

    if(!open)return;

    const controller=new AbortController();

    setLoading(true);
    setItems([]);
    setHasMore(false);
    setError("");

    void request(
      "/messenger/conversations/"+id+
        "/aid-completion-history",

      scope,

      "GET",

      undefined,

      controller.signal

    ).then(value=>{

      if(controller.signal.aborted)return;

      if(
        !object(value) ||
        value.conversationId!==id ||
        !Array.isArray(value.items) ||
        value.items.length>10 ||
        !value.items.every(validHistory) ||
        typeof value.hasMore!=="boolean"
      ){
        throw new Error("INVALID_AID_HISTORY");
      }

      setItems(value.items);
      setHasMore(value.hasMore);

    }).catch(()=>{

      if(!controller.signal.aborted){

        setItems([]);

        setError(
          "Không thể tải lịch sử tương trợ."
        );
      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return ()=>controller.abort();

  },[scope,id,revision,open,refresh]);

  return (
    <section className="ccaid-panel">

      <button
        type="button"
        className="ccaid-header"
        aria-expanded={open}
        onClick={()=>setOpen(v=>!v)}
      >

        <span aria-hidden="true">◷</span>

        <span className="ccaid-heading">
          <strong>Lịch sử tương trợ</strong>
          <small>Kết quả các đăng ký đã kết thúc</small>
        </span>

        <span aria-hidden="true">
          {open?"⌃":"⌄"}
        </span>

      </button>

      {open&&(
        <div className="ccaid-detail"
          aria-busy={loading}
        >

          {loading&&<small role="status">
            Đang tải lịch sử…
          </small>}

          {error&&<>
            <p role="alert" className="ccaid-error">
              {error}
            </p>

            <button
              type="button"
              className="ccaid-secondary"
              onClick={()=>setRefresh(v=>v+1)}
            >
              Tải lại
            </button>
          </>}

          {!loading&&!error&&items.length===0&&(
            <small>Chưa có kết quả tương trợ đã kết thúc.</small>
          )}

          {!loading&&!error&&items.map(record=>(
            <article
              key={record.agreementId}
              className="cccompletion-item"
            >

              <strong>{record.title}</strong>

              <span className={
                record.status==="COMPLETED"
                  ?"ccaid-confirmed"
                  :"ccaid-muted"
              }>
                {record.status==="COMPLETED"
                  ?"Đã hoàn thành"
                  :"Đã hủy đăng ký"}
              </span>

              {record.items.map(line=>(
                <div
                  key={line.itemId}
                  className="cccompletion-item"
                >

                  <div className="cccompletion-row">
                    <strong>{line.name}</strong>
                    <span>
                      {qty(line.received)}/{qty(line.agreed)}
                      {" "+line.unit}
                    </span>
                  </div>

                  <progress
                    max={Number(line.agreed)}
                    value={Number(line.received)}
                    aria-label={"Thực nhận "+line.name}
                  />

                  <small>
                    Chưa thực nhận: {qty(line.remaining)}
                    {" "+line.unit}
                  </small>

                </div>
              ))}

              {record.rounds.length>0&&(
                <details className="cccompletion-history">

                  <summary>Các đợt xác nhận</summary>

                  {record.rounds.map(round=>(
                    <div
                      className="cccompletion-history-row"
                      key={round.id}
                    >

                      <div>
                        <strong>Đợt {round.roundNo}</strong>
                        {round.closedAt&&<small>
                          {new Date(round.closedAt)
                            .toLocaleString("vi-VN")}
                        </small>}
                      </div>

                      <span>{labels[round.status]}</span>

                    </div>
                  ))}

                  {record.hasMoreRounds&&(
                    <small>
                      Đang hiển thị 20 đợt gần nhất.
                    </small>
                  )}

                </details>
              )}

              {record.status==="CANCELLED"&&(
                <small>
                  Cam kết đã kết thúc. Kết quả đã thực nhận
                  trước đó vẫn được giữ nguyên.
                </small>
              )}

            </article>
          ))}

          {hasMore&&(
            <small>
              Đang hiển thị tối đa 10 thỏa thuận gần nhất.
            </small>
          )}

        </div>
      )}

    </section>
  );
}