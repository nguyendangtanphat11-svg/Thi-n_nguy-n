import {useEffect,useRef,useState} from 'react';
import {request} from '../community/workspace-api';

const providers=[

  {id:'GROQ',name:'Groq',type:'Cloud AI'},
  {id:'GEMINI',name:'Gemini',type:'Google AI'},
  {id:'CLOUDFLARE',name:'Cloudflare',type:'Workers AI'},
  {id:'OLLAMA',name:'Ollama',type:'Local AI'}

] as const;

type ProviderId=typeof providers[number]['id'];

type Result={

  provider:ProviderId;
  status:string;
  ok:boolean;
  latencyMs:number;
  checkedAt:string;

};

const labels:Record<string,string>={

  SUCCESS:'Kết nối thành công',
  DISABLED:'Nhà cung cấp đang tắt',
  NOT_CONFIGURED:'Chưa cấu hình hoặc model không hợp lệ',
  AUTH_FAILED:'Lỗi xác thực API',
  RATE_LIMITED:'Đã đạt giới hạn sử dụng',
  TIMEOUT:'Quá thời gian phản hồi',
  UPSTREAM_UNAVAILABLE:'Nhà cung cấp không khả dụng',
  INVALID_RESPONSE:'Phản hồi không hợp lệ',
  INVALID_REQUEST:'Yêu cầu không được chấp nhận',
  SAFETY_BLOCKED:'Phản hồi bị chặn',
  ABORTED:'Đã dừng kiểm tra',
  BUSY:'Đang bận, vui lòng thử lại',
  CLIENT_ERROR:'Không thể kết nối API quản trị'

};

function parse(
  raw:unknown,
  provider:ProviderId
):Result{

  if(!raw||typeof raw!=='object'){
    throw new Error('Invalid provider result');
  }

  const value=raw as Record<string,unknown>;

  if(
    value.provider!==provider||
    typeof value.status!=='string'||
    !Object.hasOwn(labels,value.status)||
    typeof value.ok!=='boolean'||
    value.ok!==(value.status==='SUCCESS')||
    typeof value.latencyMs!=='number'||
    !Number.isSafeInteger(value.latencyMs)||
    value.latencyMs<0||
    typeof value.checkedAt!=='string'||
    !Number.isFinite(Date.parse(value.checkedAt))
  ){
    throw new Error('Invalid provider result');
  }

  return value as unknown as Result;

}

export default function AdminNovaProviders(
  {scope}:{scope:string}
){

  const [busy,setBusy]=useState<ProviderId|null>(null);

  const [results,setResults]=useState<
    Partial<Record<ProviderId,Result>>
  >({});

  const lock=useRef(false);
  const controller=useRef<AbortController|null>(null);

  useEffect(()=>()=>controller.current?.abort(),[]);

  async function test(provider:ProviderId){

    if(lock.current)return;

    lock.current=true;

    const current=new AbortController();

    controller.current=current;

    setBusy(provider);

    setResults(previous=>{
      const next={...previous};
      delete next[provider];
      return next;
    });

    try{

      const raw=await request(

        '/moderation/nova/provider-test',

        scope,

        'POST',

        {
          provider,
          confirm:true
        },

        current.signal

      );

      if(current.signal.aborted)return;

      const result=parse(raw,provider);

      setResults(previous=>({

        ...previous,

        [provider]:result

      }));

    }catch{

      setResults(previous=>({

        ...previous,

        [provider]:{

          provider,

          status:current.signal.aborted
            ?'ABORTED'
            :'CLIENT_ERROR',

          ok:false,

          latencyMs:0,

          checkedAt:new Date().toISOString()

        }

      }));

    }finally{

      controller.current=null;
      lock.current=false;
      setBusy(null);

    }

  }

  return <section className="ccw-panel ccw-stack cca-provider-test">

    <header className="cca-provider-test-head">

      <div>

        <span className="ccw-kicker">
          NOVA CONNECTIVITY
        </span>

        <h2>Kết nối nhà cung cấp AI</h2>

        <p>
          Kiểm tra API, model và phản hồi thực tế.
        </p>

      </div>

      {busy&&

        <button
          type="button"
          className="ccw-button ccw-outline"
          onClick={()=>controller.current?.abort()}
        >Dừng kiểm tra</button>

      }

    </header>

    <p className="cca-provider-test-note">

      Mỗi lần kiểm tra sẽ gửi một câu chào thử nghiệm
      tới nhà cung cấp đã chọn và có thể sử dụng hạn mức API.
      Không gửi dữ liệu người dùng.

    </p>

    <div className="cca-provider-test-grid">

      {providers.map(provider=>{

        const result=results[provider.id];

        return <article key={provider.id}>

          <div className="cca-provider-test-title">

            <span className="cca-provider-symbol">
              {provider.name.charAt(0)}
            </span>

            <div>

              <strong>{provider.name}</strong>

              <small>{provider.type}</small>

            </div>

          </div>

          <div
            className="cca-provider-test-state"
            data-state={
              busy===provider.id
                ?'TESTING'
                :result?.status??'UNTESTED'
            }
            role="status"
          >

            {busy===provider.id
              ?'Đang kiểm tra...'
              :result
                ?labels[result.status]
                :'Chưa kiểm tra kết nối'}

          </div>

          {result&&

            <div className="cca-provider-test-details">

              {result.ok&&

                <small>
                  Thời gian: {result.latencyMs} ms
                </small>

              }

              <small>
                {new Date(
                  result.checkedAt
                ).toLocaleString('vi-VN')}
              </small>

            </div>

          }

          <button

            type="button"

            className="ccw-button ccw-outline"

            disabled={busy!==null}

            onClick={()=>void test(provider.id)}

          >
            {busy===provider.id
              ?'Đang kiểm tra...'
              :result
                ?'Kiểm tra lại'
                :'Kiểm tra kết nối'}
          </button>

        </article>;

      })}

    </div>

  </section>;

}