import {useEffect,useRef,useState} from "react";
import {isApiError} from "../../services/api-error";

import {
  completionApi,
  millis,
  type CompletionTarget,
  type CompletionView,
  type TermItem
} from "./aid-completion-api";

import "./aid-completion.css";

const labels:Record<string,string>={
  WAITING:"Đang chờ xác nhận",
  DISPUTED:"Kết quả chưa thống nhất",
  NO_RECEIPT:"Chưa thực nhận",
  APPLIED_PARTIAL:"Đã ghi nhận một phần",
  APPLIED_FULL:"Đã ghi nhận đầy đủ",
  VOID:"Lượt xác nhận đã đóng"
};

const quantity=(v:string)=>
  Number(v).toLocaleString("vi-VN",{
    maximumFractionDigits:3
  });

function message(e:unknown){
  if(isApiError(e)){
    if(e.status===409)
      return "Dữ liệu đã thay đổi. Kiểm tra lại trước khi gửi.";
    if(e.status===429)
      return "Bạn thao tác quá nhanh.";
    if([401,403,404].includes(e.status??0))
      return "Kết quả không còn khả dụng hoặc bạn không có quyền xem.";
  }

  return "Không thể xác nhận thao tác. Hãy tải lại để kiểm tra trạng thái.";
}

export function MessengerAidCompletion({
  scope,target,terms,revision,disabled
}:{
  scope:string;
  target:CompletionTarget;
  terms:readonly TermItem[];
  revision:number;
  disabled:boolean;
}){

  const [view,setView]=useState<CompletionView|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [refresh,setRefresh]=useState(0);

  const [draft,setDraft]=useState<{
    roundId:string;
    values:Record<string,string>;
  }>({roundId:"",values:{}});

  const lock=useRef(false);
  const writer=useRef<AbortController|null>(null);

  const {
    conversationId,registrationId,sourceId,
    agreementId,termsHash,kind,isOwner
  }=target;

  const currentTarget:CompletionTarget={
    conversationId,registrationId,sourceId,
    agreementId,termsHash,kind,isOwner
  };

  useEffect(()=>{
    if(disabled)return;

    const controller=new AbortController();

    setLoading(true);
    setView(null);
    setError("");

    void completionApi.read(
      scope,
      {
        conversationId,registrationId,sourceId,
        agreementId,termsHash,kind,isOwner
      },
      terms,
      controller.signal
    ).then(v=>{
      if(!controller.signal.aborted)setView(v);
    }).catch(e=>{
      if(!controller.signal.aborted)setError(message(e));
    }).finally(()=>{
      if(!controller.signal.aborted)setLoading(false);
    });

    return ()=>controller.abort();

  },[
    scope,conversationId,registrationId,sourceId,
    agreementId,termsHash,kind,isOwner,terms,
    revision,refresh,disabled
  ]);

  useEffect(()=>()=>{
    writer.current?.abort();
  },[]);

  const round=view?.activeRound??null;

  const remaining=view?.items.filter(
    line=>(millis(line.remaining)??0n)>0n
  )??[];

  const values=draft.roundId===round?.id
    ?draft.values:{};

  const validReport=remaining.length>0 &&
    remaining.every(line=>{
      const n=millis(values[line.itemId]);
      const max=millis(line.remaining);

      return n!==null&&max!==null&&n<=max;
    });

  function term(id:string){
    return terms.find(item=>item.itemId===id);
  }

  function change(id:string,value:string){
    if(!round)return;

    setDraft(old=>({
      roundId:round.id,
      values:{
        ...(old.roundId===round.id?old.values:{}),
        [id]:value
      }
    }));
  }

  function fillPackage(received:boolean){
    if(!round)return;

    setDraft({
      roundId:round.id,
      values:Object.fromEntries(
        remaining.map(line=>[
          line.itemId,
          received?line.remaining:"0.000"
        ])
      )
    });
  }

  async function execute(action:"OPEN"|"REPORT"|"RETRY"){

    if(
      lock.current||busy||loading||
      disabled||!view||!view.writeEnabled
    )return;

    if(action==="OPEN"&&(
      !view.canOpenRound||view.nextRoundNo===null
    ))return;

    if(action==="RETRY"&&(
      !round||
      round.status!=="DISPUTED"||
      !view.disputeRetry?.canRequest
    ))return;

    if(action==="RETRY"&&!window.confirm(
      "Bạn đồng ý đóng lượt báo cáo không khớp khi cả hai bên cùng xác nhận? Báo cáo cũ vẫn được giữ nguyên."
    ))return;

    if(action==="REPORT"&&(
      !view.canSubmitReport||!round||!validReport
    ))return;

    if(action==="REPORT"){
      if(view.mode==="WHOLE_PACKAGE"){
        const allZero=remaining.every(
          x=>millis(values[x.itemId])===0n
        );
        const allFull=remaining.every(
          x=>millis(values[x.itemId])===millis(x.remaining)
        );
        if(!allZero&&!allFull)return;
      }

      if(!window.confirm(
        "Bạn xác nhận đây là số lượng thực tế? Báo cáo đã gửi không thể chỉnh sửa trong lượt này."
      ))return;
    }

    lock.current=true;
    setBusy(true);
    setError("");
    setNotice("");

    const controller=new AbortController();
    writer.current=controller;

    try{

      if(action==="RETRY"&&round){

        await completionApi.retry(
          scope,currentTarget,round,
          controller.signal
        );

      }else if(action==="OPEN"&&view.nextRoundNo!==null){
        await completionApi.open(
          scope,currentTarget,view.nextRoundNo,
          controller.signal
        );
      }else if(round){

        await completionApi.report(
          scope,currentTarget,round,
          remaining.map(line=>({
            itemId:line.itemId,
            quantity:values[line.itemId]??""
          })),
          controller.signal
        );
      }

      if(!controller.signal.aborted){
        setDraft({roundId:"",values:{}});
        setNotice(
          action==="OPEN"
            ?"Đã mở lượt xác nhận."
            :action==="RETRY"
              ?"Đã ghi nhận đồng ý đối chiếu lại."
              :"Đã gửi báo cáo. Đang cập nhật kết quả."
        );
      }

    }catch(e){
      if(!controller.signal.aborted)setNotice(message(e));
    }finally{
      lock.current=false;

      if(!controller.signal.aborted){
        setBusy(false);
        setView(null);
        setLoading(true);
        setRefresh(v=>v+1);
      }
    }
  }

  const blocked=busy||loading||disabled;

  return (
    <section className="cccompletion" aria-busy={loading||busy}>

      <header className="cccompletion-header">
        <div>
          <strong>Kết quả hỗ trợ</strong>
          <small>Tiến độ thực nhận và đối chiếu hai bên</small>
        </div>

        <button type="button"
          className="ccaid-secondary"
          disabled={blocked}
          onClick={()=>setRefresh(v=>v+1)}>
          Tải lại
        </button>
      </header>

      {notice&&<p role="status" className="cccompletion-note">
        {notice}
      </p>}

      {error&&<p role="alert" className="ccaid-error">
        {error}
      </p>}

      {loading&&<small>Đang tải kết quả…</small>}

      {view&&<>

        <div className="cccompletion-items">

          {view.items.map(line=>{
            const item=term(line.itemId);

            return (
              <div key={line.itemId} className="cccompletion-item">

                <div className="cccompletion-row">
                  <strong>{item?.name}</strong>
                  <span>{quantity(line.received)} / {quantity(line.agreed)} {item?.unit}</span>
                </div>

                <progress
                  max={Number(line.agreed)}
                  value={Number(line.received)}
                  aria-label={"Tiến độ "+(item?.name??"vật phẩm")}
                />

                <small>Còn lại: {quantity(line.remaining)} {item?.unit}</small>
              </div>
            );
          })}

        </div>

        {view.completed?(
          <div className="ccaid-success">
            Đã hoàn thành thỏa thuận
          </div>
        ):round?(
          <div className="cccompletion-round">

            <div className="cccompletion-row">
              <strong>Đợt {round.roundNo}</strong>
              <span className="cccompletion-status">
                {labels[round.status]}
              </span>
            </div>

            <div className="cccompletion-people">
              <span>Bạn: {round.myReported?"Đã gửi":"Chưa gửi"}</span>
              <span>Đối phương: {round.peerReported?"Đã gửi":"Chưa gửi"}</span>
            </div>

            {round.status==="DISPUTED"?(
              <>
              <p className="ccaid-error">
                Hai báo cáo chưa khớp. Số lượng chưa được cập nhật trong đợt này.
              </p>

              {view.disputeRetry&&(
                <div className="cccompletion-round">

                  <strong>Đối chiếu lại kết quả</strong>

                  <small>
                    Báo cáo cũ được giữ trong lịch sử.
                    Cần cả hai bên đồng ý để đóng lượt này.
                  </small>

                  <div className="cccompletion-people">

                    <span>
                      Bạn: {view.disputeRetry.myConsent
                        ?"Đã đồng ý"
                        :"Chưa đồng ý"}
                    </span>

                    <span>
                      Đối phương: {view.disputeRetry.peerConsent
                        ?"Đã đồng ý"
                        :"Chưa đồng ý"}
                    </span>

                  </div>

                  {view.disputeRetry.myConsent?(
                    <small role="status">
                      Đang chờ đối phương đồng ý.
                    </small>
                  ):(
                    <button
                      type="button"
                      className="ccaid-primary"
                      disabled={
                        blocked||
                        !view.disputeRetry.canRequest
                      }
                      onClick={()=>void execute("RETRY")}
                    >
                      {view.disputeRetry.peerConsent
                        ?"Đồng ý đối chiếu lại"
                        :"Đề nghị đối chiếu lại"}
                    </button>
                  )}

                </div>
              )}
            </>
            ):round.myReported?(
              <p className="cccompletion-note">
                Báo cáo đã được lưu. Đang chờ đối phương xác nhận độc lập.
              </p>
            ):view.canSubmitReport&&(
              <>

                <small>Nhập số lượng thực tế trong đợt này.</small>

                {view.mode==="WHOLE_PACKAGE"?(
                  <div className="cccompletion-package">
                    <button type="button"
                      className="ccaid-secondary"
                      disabled={blocked}
                      onClick={()=>fillPackage(true)}>
                      Đã nhận đủ gói
                    </button>

                    <button type="button"
                      className="ccaid-secondary"
                      disabled={blocked}
                      onClick={()=>fillPackage(false)}>
                      Chưa nhận
                    </button>
                  </div>
                ):null}

                {remaining.map(line=>{
                  const item=term(line.itemId);

                  return (
                    <label key={line.itemId} className="cccompletion-field">

                      <span>{item?.name} · Tối đa {quantity(line.remaining)} {item?.unit}</span>

                      <input
                        type="text"
                        inputMode="decimal"
                        maxLength={13}
                        placeholder="Nhập số lượng"
                        value={values[line.itemId]??""}
                        disabled={blocked||view.mode==="WHOLE_PACKAGE"}
                        onChange={e=>change(
                          line.itemId,
                          e.target.value.replace(",",".")
                        )}
                      />

                    </label>
                  );
                })}

                <button type="button"
                  className="ccaid-primary"
                  disabled={blocked||!validReport}
                  onClick={()=>void execute("REPORT")}>
                  {busy?"Đang gửi…":"Gửi báo cáo xác nhận"}
                </button>

              </>
            )}

          </div>
        ):view.canOpenRound?(
          <button type="button"
            className="ccaid-primary"
            disabled={blocked}
            onClick={()=>void execute("OPEN")}>
            Mở đợt xác nhận kết quả
          </button>
        ):null}

        {!view.writeEnabled&&!view.completed&&(
          <small className="cccompletion-note">
            Chức năng gửi báo cáo chưa được kích hoạt.
          </small>
        )}

        {view.history.length>0&&(
          <details className="cccompletion-history">
            <summary>Lịch sử xác nhận</summary>

            {view.history.map(row=>(
              <div key={row.id} className="cccompletion-history-row">
                <div>
                  <strong>Đợt {row.roundNo}</strong>
                  <small>
                    {new Date(row.closedAt??row.createdAt)
                      .toLocaleString("vi-VN")}
                  </small>
                </div>

                <span>{labels[row.status]}</span>
              </div>
            ))}

            {view.hasMoreHistory&&(
              <small>Đang hiển thị tối đa 20 đợt gần nhất.</small>
            )}
          </details>
        )}

      </>}

      <small className="cccompletion-note">
        Chỉ ghi nhận vật phẩm khi hai bên có báo cáo trùng khớp.
        Không chia sẻ báo cáo riêng của đối phương.
      </small>

    </section>
  );
}