import "./my-activities-progress.css";

type ProgressLine = {
  itemId:string;
  name:string;
  unit:string;
  agreed:string;
  received:string;
  remaining:string;
};

type ProgressState =
  | "AGREED"
  | "WAITING_REPORT"
  | "DISPUTED"
  | "PARTIAL_RECEIVED"
  | "COMPLETED"
  | "CANCELLED";

type ValidProgress = {
  state:ProgressState;
  title:string;
  wholePackage:boolean;
  items:ProgressLine[];
  totalRounds:number;
  appliedRounds:number;
};

export type ActivityProgress =
  | ValidProgress
  | {state:"UNKNOWN"};

const object = (
  value:unknown
):value is Record<string,unknown> =>
  !!value &&
  typeof value==="object" &&
  !Array.isArray(value);

function millis(value:unknown):bigint|null {

  if(
    typeof value!=="string" ||
    !/^(0|[1-9][0-9]{0,8})(?:\.[0-9]{1,3})?$/.test(value)
  )return null;

  const [whole="0",fraction=""]=value.split(".");

  return BigInt(whole)*1000n+
    BigInt(fraction.padEnd(3,"0"));
}

function validLine(value:unknown):value is ProgressLine{

  if(
    !object(value) ||
    typeof value.itemId!=="string" ||
    !/^[1-9][0-9]{0,19}$/.test(value.itemId) ||
    typeof value.name!=="string" ||
    typeof value.unit!=="string"
  )return false;

  const agreed=millis(value.agreed);
  const received=millis(value.received);
  const remaining=millis(value.remaining);

  return agreed!==null &&
    agreed>0n &&
    received!==null &&
    remaining!==null &&
    received+remaining===agreed;
}

export const activityProgressLabels:Record<string,string>={
  AGREED:"Đã thống nhất hỗ trợ",
  WAITING_REPORT:"Chờ xác nhận kết quả",
  DISPUTED:"Kết quả chưa thống nhất",
  PARTIAL_RECEIVED:"Đã thực nhận một phần",
  COMPLETED:"Hoàn thành",
  CANCELLED:"Đã hủy",
  UNKNOWN:"Chưa xác định tiến độ"
};

export function parseActivityProgress(
  value:unknown,
  registrationStatus:string
):ActivityProgress|null{

  if(value===null||value===undefined)
    return null;

  const unknown={state:"UNKNOWN"} as const;

  if(!object(value))return unknown;

  if(value.state==="UNKNOWN")return unknown;

  if(
    typeof value.state!=="string" ||
    ![
      "AGREED",
      "WAITING_REPORT",
      "DISPUTED",
      "PARTIAL_RECEIVED",
      "COMPLETED",
      "CANCELLED"
    ].includes(value.state) ||

    typeof value.title!=="string" ||
    typeof value.wholePackage!=="boolean" ||

    !Array.isArray(value.items) ||
    value.items.length<1 ||
    value.items.length>50 ||
    !value.items.every(validLine) ||

    typeof value.totalRounds!=="number" ||
    !Number.isSafeInteger(value.totalRounds) ||
    value.totalRounds<0 ||
    value.totalRounds>1000 ||

    typeof value.appliedRounds!=="number" ||
    !Number.isSafeInteger(value.appliedRounds) ||
    value.appliedRounds<0 ||
    value.appliedRounds>value.totalRounds
  )return unknown;

  const lines=value.items;

  const ids=new Set(
    lines.map(line=>line.itemId)
  );

  if(ids.size!==lines.length)return unknown;

  const completed=lines.every(
    line=>millis(line.remaining)===0n
  );

  const received=lines.some(
    line=>(millis(line.received)??0n)>0n
  );

  if(
    completed!==(value.state==="COMPLETED") ||

    (value.state==="CANCELLED" &&
      registrationStatus!=="CANCELLED") ||

    (value.state==="COMPLETED" &&
      registrationStatus!=="COMPLETED") ||

    (!["CANCELLED","COMPLETED"].includes(value.state) &&
      registrationStatus!=="APPROVED") ||

    (value.state==="PARTIAL_RECEIVED"&&!received) ||

    (received!==(value.appliedRounds>0))
  )return unknown;

  return {
    state:value.state as ProgressState,
    title:value.title,
    wholePackage:value.wholePackage,
    items:lines,
    totalRounds:value.totalRounds,
    appliedRounds:value.appliedRounds
  };
}

const quantityFormat=new Intl.NumberFormat(
  "vi-VN",
  {maximumFractionDigits:3}
);

function format(value:string){
  return quantityFormat.format(Number(value));
}

// ==========================================
// COMPONENT
// ==========================================

export function ActivityReceiptProgress({
  progress,
  compact=false
}:{
  progress:ActivityProgress|null;
  compact?:boolean;
}){

  if(!progress)return null;

  if(progress.state==="UNKNOWN"){
    return (
      <p className="ccap5-note">
        Chưa xác định được tiến độ đối chiếu.
      </p>
    );
  }

  const visible=compact
    ?progress.items.slice(0,3)
    :progress.items;

  return (
    <section
      className="ccap5-progress"
      aria-label="Tiến độ thực nhận"
    >

      <div className="ccap5-header">
        <strong>Kết quả hỗ trợ</strong>

        <span
          className="ccap5-state"
          data-state={progress.state}
        >
          {activityProgressLabels[progress.state]}
        </span>
      </div>

      {progress.state==="DISPUTED"&&(
        <p className="ccap5-note">
          Hai báo cáo chưa thống nhất.
          Chỉ hiển thị số lượng đã đối chiếu thành công.
        </p>
      )}

      {visible.map(line=>{

        const agreed=millis(line.agreed)!;
        const received=millis(line.received)!;

        const percent=
          Number(received)*100/Number(agreed);

        return (
          <div
            className="ccap5-item"
            key={line.itemId}
          >

            <div className="ccap5-item-heading">
              <strong>{line.name}</strong>

              <span>
                {format(line.received)}
                {" / "}
                {format(line.agreed)}
                {" "+line.unit}
              </span>
            </div>

            <progress
              max={100}
              value={percent}
              aria-label={
                "Tiến độ thực nhận "+line.name
              }
              aria-valuetext={
                format(line.received)+
                " trên "+
                format(line.agreed)+
                " "+line.unit
              }
            />

            <div className="ccap5-item-meta">

              <span>
                {millis(line.remaining)===0n
                  ?"Đã nhận đủ"
                  :"Chưa thực nhận: "+
                    format(line.remaining)+
                    " "+line.unit}
              </span>

              <span>{Math.floor(percent)}%</span>

            </div>

          </div>
        );
      })}

      {compact&&progress.items.length>3&&(
        <small className="ccap5-note">
          Và {progress.items.length-3} vật phẩm khác.
          Xem chi tiết để theo dõi đầy đủ.
        </small>
      )}

      <footer className="ccap5-footer">

        <span>
          {progress.appliedRounds} đợt đã đối chiếu
        </span>

        <span>
          {progress.totalRounds} lượt xác nhận
        </span>

      </footer>

      {progress.state==="CANCELLED"&&(
        <p className="ccap5-note">
          Đăng ký đã kết thúc.
          Kết quả đã ghi nhận trước đó vẫn được lưu.
          Phần chưa thực nhận không phải cam kết đang hoạt động.
        </p>
      )}

    </section>
  );
}