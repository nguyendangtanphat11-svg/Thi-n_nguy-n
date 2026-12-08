// NOVA-ADMIN-05A
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {request} from '../community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';

type ProviderSelection =
  'AUTO'|'GROQ'|'GEMINI'|'CLOUDFLARE'|'OLLAMA';

const providerNames=[
  'GROQ','GEMINI','CLOUDFLARE','OLLAMA'
];

type Message={
  role:'user'|'assistant';
  content:string;
};

type Answer={
  provider:string;
  model:string;
  content:string;
};

function parseAnswer(value:unknown):Answer{

  if(!value||typeof value!=='object'){
    throw new Error('Phản hồi Nova không hợp lệ.');
  }

  const row=value as Record<string,unknown>;

  if(
    typeof row.content!=='string'||
    !row.content.trim()||
    typeof row.model!=='string'||
    typeof row.provider!=='string'||!providerNames.includes(row.provider)
  ){
    throw new Error('Phản hồi Nova không hợp lệ.');
  }

  return {
    provider:row.provider,
    model:row.model,
    content:row.content
  };

}

const suggestions=[
  {
    label:'Quản lý người dùng',
    prompt:'Gợi ý cách tổ chức quản lý tài khoản và phân quyền ADMIN.'
  },
  {
    label:'Hoạt động thiện nguyện',
    prompt:'Đề xuất cách quản lý hoạt động tương trợ hiệu quả.'
  },
  {
    label:'Tổ chức và chiến dịch',
    prompt:'Gợi ý tiêu chí đánh giá tiến độ chiến dịch thiện nguyện.'
  },
  {
    label:'Phân tích hệ thống',
    prompt:'Gợi ý những chỉ số nên có trên Dashboard quản trị.'
  }
];

export default function AdminNovaChat(
  {scope}:{scope:string}
){

  const [messages,setMessages]=useState<Message[]>([]);
  const [draft,setDraft]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [model,setModel]=useState('');
  const [consent,setConsent]=useState(false);

  const [selection,setSelection]=
    useState<ProviderSelection>('AUTO');

  const requiresConsent=selection!=='OLLAMA';

  function changeProvider(next:ProviderSelection){

    if(lock.current||next===selection)return;

    setSelection(next);
    setMessages([]);
    setModel('');
    setError('');
    setConsent(false);

  }

  const controller=useRef<AbortController|null>(null);
  const bottom=useRef<HTMLDivElement>(null);
  const lock=useRef(false);

  useEffect(()=>()=>controller.current?.abort(),[]);

  useEffect(()=>{
    bottom.current?.scrollIntoView({
      block:'nearest',
      behavior:'smooth'
    });
  },[messages,busy]);

  async function send(event:FormEvent<HTMLFormElement>){

    event.preventDefault();

    const text=draft.trim();

    if(
      lock.current||
      (requiresConsent&&!consent)||
      !text||
      text.length>3000
    ){
      return;
    }

    lock.current=true;

    const next:Message[]=[
      ...messages.slice(-10),
      {role:'user',content:text}
    ];

    const requestController=new AbortController();

    controller.current=requestController;

    setMessages(next);
    setDraft('');
    setBusy(true);
    setError('');

    try{

      const raw=await request(
        '/moderation/nova/chat',
        scope,
        'POST',
        {
          messages:next,
          provider:selection,
          externalConsent:requiresConsent&&consent
        },
        requestController.signal
      );

      if(requestController.signal.aborted)return;

      const result=parseAnswer(raw);

      setModel(result.provider+' · '+result.model);

      setMessages([
        ...next,
        {
          role:'assistant',
          content:result.content
        }
      ]);

    }catch(e){

      if(!requestController.signal.aborted){
        setError(getApiErrorMessage(e));
      }

      // Remove unanswered request so retries preserve
      // the correct user/assistant conversation sequence.
      setMessages(next.slice(0,-1));
      setDraft(text);

    }finally{

      lock.current=false;
      controller.current=null;
      setBusy(false);

    }

  }

  function reset(){

    if(lock.current)return;

    setMessages([]);
    setDraft('');
    setError('');
    setModel('');

  }

  return <section className="cca-nova-chat">

    <header className="cca-nova-chat-head">

      <div className="cca-nova-chat-identity">

        <div className="cca-nova-chat-logo">N</div>

        <div>

          <h2>Trò chuyện với Nova</h2>

          <small>
            {model||selection}
          </small>

        </div>

      </div>

      <button
        type="button"
        className="ccw-button ccw-outline"
        disabled={busy}
        onClick={reset}
      >Cuộc trò chuyện mới</button>

    </header>

    <div
      className="cca-nova-chat-content"
      role="log"
      aria-live="polite"
    >

      {!messages.length&&

        <div className="cca-nova-welcome">

          <div className="cca-nova-welcome-icon">N</div>

          <h2>Nova có thể hỗ trợ gì?</h2>

          <p>
            Trợ lý tư vấn quản trị Community Connect.
          </p>

          <div className="cca-nova-suggestions">

            {suggestions.map(item=>

              <button
                type="button"
                key={item.label}
                disabled={busy}
                onClick={()=>setDraft(item.prompt)}
              >
                {item.label}
                <span>↗</span>
              </button>

            )}

          </div>

        </div>

      }

      {messages.map((message,index)=>

        <article
          key={index}
          className="cca-nova-message"
          data-role={message.role}
        >

          <strong>
            {message.role==='user'
              ?'Quản trị viên'
              :'Nova ADMIN'}
          </strong>

          <div>{message.content}</div>

        </article>

      )}

      {busy&&

        <p className="cca-nova-thinking" role="status">
          Nova đang xử lý yêu cầu...
        </p>

      }

      {error&&

        <p role="alert" className="ccw-error">
          {error}
        </p>

      }

      <div ref={bottom}/>

    </div>

    <form
      className="cca-nova-composer"
      onSubmit={send}
    >

      {requiresConsent&&<label className="cca-nova-consent">

        <input
          type="checkbox"
          checked={consent}
          disabled={busy}
          onChange={e=>setConsent(e.target.checked)}
        />

        <span>
          Đồng ý gửi câu hỏi và ngữ cảnh trò chuyện tới nhà cung cấp AI đã chọn. AUTO có thể chuyển nhà cung cấp nếu Backend cho phép dự phòng.
          Không nhập mật khẩu, khóa API hoặc dữ liệu riêng tư.
        </span>

      </label>}

      <div className="cca-nova-input-box">

        <textarea
          value={draft}
          aria-label="Câu hỏi dành cho Nova ADMIN"
          placeholder="Nhập yêu cầu dành cho Nova..."
          rows={3}
          maxLength={3000}
          disabled={busy}
          onChange={e=>setDraft(e.target.value)}
        />

        <div className="cca-nova-composer-footer">

          <div className="cca-nova-provider-picker">

            <select
              aria-label="Chọn nhà cung cấp AI"
              value={selection}
              disabled={busy}
              onChange={event=>
                changeProvider(
                  event.target.value as ProviderSelection
                )
              }
            >
              <option value="AUTO">AUTO</option>
              <option value="GROQ">Groq</option>
              <option value="GEMINI">Gemini</option>
              <option value="CLOUDFLARE">Cloudflare</option>
              <option value="OLLAMA">Ollama - Local</option>
            </select>

            <small>{draft.length}/3000</small>

          </div>

          {busy?

            <button
              type="button"
              className="ccw-button ccw-outline"
              onClick={()=>controller.current?.abort()}
            >Dừng</button>

          :<button
              type="submit"
              className="ccw-button ccw-primary"
              disabled={(requiresConsent&&!consent)||!draft.trim()}
            >Gửi yêu cầu ↑</button>}

        </div>

      </div>

      <small className="cca-nova-disclaimer">
        Đổi nhà cung cấp sẽ bắt đầu cuộc trò chuyện mới. Nova chưa truy cập database.
        Câu trả lời chỉ mang tính tư vấn.
      </small>

    </form>

  </section>;

}