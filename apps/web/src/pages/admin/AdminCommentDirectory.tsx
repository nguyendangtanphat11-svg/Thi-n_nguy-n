// FIX-ADMIN-008
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAdminRead } from '../../features/admin/useAdminRead';
import { request, workspaceApi, isId } from '../../features/community/workspace-api';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import type { CommunityModerationReviewResponseDto } from '@community-connect/api-contracts';
import '../../features/admin/admin-comments.css';

const states = ['PENDING','APPROVED','HIDDEN','REJECTED'] as const;
type Status=typeof states[number];
type Action='DETAIL'|'EDIT'|'HIDE'|'DELETE'|'REQUEUE'|'APPROVE'|'REJECT';
const statusLabels:Record<Status,string>={PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',HIDDEN:'Đã ẩn',REJECTED:'Từ chối'};
const labels:Record<Action,string>={DETAIL:'Chi tiết',EDIT:'Chỉnh sửa',HIDE:'Ẩn',DELETE:'Xóa vĩnh viễn',REQUEUE:'Khôi phục',APPROVE:'Phê duyệt',REJECT:'Từ chối'};
type Row={id:string;postId:string;authorId:string;parentId:string|null;author:string|null;content:string;status:Status;createdAt:string;postTitle:string;parentContent:string|null;canManage:boolean;canReview:boolean};
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function isStatus(v:unknown):v is Status{return states.some(s=>s===v);}
function parse(v:unknown){
  if(!record(v)||!Array.isArray(v.items)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();
  const rows:Row[]=v.items.map((r:unknown)=>{
    if(!record(r)||!isId(r.id)||!isId(r.postId)||!isId(r.authorId)||!(r.parentId===null||isId(r.parentId))||!(r.author===null||typeof r.author==='string')||typeof r.content!=='string'||!isStatus(r.status)||typeof r.createdAt!=='string'||!Number.isFinite(Date.parse(r.createdAt))||typeof r.postTitle!=='string'||!(r.parentContent===null||typeof r.parentContent==='string')||typeof r.canManage!=='boolean'||typeof r.canReview!=='boolean')throw createInvalidResponseError();
    return {id:r.id,postId:r.postId,authorId:r.authorId,parentId:r.parentId,author:r.author,content:r.content,status:r.status,createdAt:r.createdAt,postTitle:r.postTitle,parentContent:r.parentContent,canManage:r.canManage,canReview:r.canReview};
  });return {rows,next:v.nextCursor};
}
export default function AdminCommentDirectory({scope}:{scope:string}){
  const [filters,setFilters]=useState('');const [pages,setPages]=useState<string[]>([]);
  const [selected,select]=useState<{row:Row;action:Action}|null>(null);
  const [content,setContent]=useState('');const [error,setError]=useState('');
  const [notice,setNotice]=useState<{id:string;text:string}>();
  const [review,setReview]=useState<CommunityModerationReviewResponseDto>();
  const [busy,setBusy]=useState(false);const lock=useRef(false);
  const dialogRef=useRef<HTMLDialogElement>(null);

  useEffect(()=>{

    const dialog=dialogRef.current;

    if(!selected||!dialog)return;

    if(!dialog.open)dialog.showModal();

    return ()=>{
      if(dialog.open)dialog.close();
    };

  },[selected]);

  const cursor=pages.at(-1);const params=new URLSearchParams(filters);params.set('limit','20');if(cursor)params.set('cursor',cursor);
  const {data,error:loadError,retry}=useAdminRead(scope,'/moderation/comments/directory?'+params,parse);
  function clear(){select(null);setError('');setReview(undefined);setContent('');}
  function search(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current)return;const form=new FormData(e.currentTarget),p=new URLSearchParams();for(const k of ['q','status','postId']){const v=String(form.get(k)??'').trim();if(v)p.set(k,v);}clear();setNotice(undefined);setPages([]);setFilters(p.toString());retry();}
  async function open(row:Row,action:Action){
    if(lock.current)return;clear();setNotice(undefined);
    if(selected?.row.id===row.id&&selected.action===action)return;
    select({row,action});setContent(row.content);
    if(action!=='APPROVE'&&action!=='REJECT')return;
    lock.current=true;setBusy(true);
    try{const result=await workspaceApi.review(scope,{kind:'COMMENT',id:row.id});
      if(result.content.kind!=='COMMENT'||result.status!==row.status||result.content.content!==row.content||result.content.postId!==row.postId||!result.allowedDecisions.includes(action))throw new Error('Bình luận đã thay đổi hoặc chưa đủ điều kiện. Hãy làm mới danh sách.');
      setReview(result);
    }catch(e){setError(e instanceof Error&&e.message.startsWith('Bình luận đã thay đổi')?e.message:getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}
  }
  async function submit(){
    if(!selected||selected.action==='DETAIL'||lock.current)return;
    const {row,action}=selected;const isDecision=action==='APPROVE'||action==='REJECT';
    if(isDecision&&(!review||Date.parse(review.expiresAt)<=Date.now())){setError('Bản xem xét đã hết hạn. Hủy và mở lại thao tác để tải nội dung mới.');return;}
    if(action==='EDIT'&&(!content.trim()||content.trim()===row.content))return;
    lock.current=true;setBusy(true);setError('');
    try{
      if(isDecision&&review){await workspaceApi.decide(scope,{kind:'COMMENT',id:row.id,decision:action,snapshotToken:review.snapshotToken,reason:'ADMIN '+labels[action].toLowerCase()+' bình luận'});}
      else{const result=await request('/moderation/comments/'+row.id+'/manage',scope,'POST',{action,expectedStatus:row.status,expectedContent:row.content,...(action==='EDIT'?{content:content.trim()}:{})});
        const expected=action==='DELETE'?'DELETED':action==='HIDE'?'HIDDEN':action==='EDIT'?row.status:'PENDING';
        if(!record(result)||result.id!==row.id||result.status!==expected)throw createInvalidResponseError();}
      setNotice({id:row.id,text:labels[action]+' thành công.'});clear();retry();
    }catch(e){setError(getApiErrorMessage(e)+' Hãy làm mới danh sách nếu kết quả chưa rõ.');if(isDecision)setReview(undefined);}
    finally{lock.current=false;setBusy(false);}
  }
  return <div className="ccw-stack cca-comment-manager">

    <header className="cca-overview-head">

      <span className="ccw-kicker">
        QUẢN LÝ NỘI DUNG
      </span>

      <h1>Quản lý bình luận</h1>

      <p>
        Xem, chỉnh sửa và quản lý bình luận cộng đồng.
      </p>

    </header>

    <section className="ccw-panel ccw-stack">

      <div className="ccw-section-head">

        <h2>Danh sách bình luận</h2>

        <button
          type="button"
          className="ccw-button ccw-outline"
          disabled={busy}
          onClick={()=>{
            clear();
            setNotice(undefined);
            retry();
          }}
        >Làm mới</button>

      </div>

      <form
        className="cca-comment-filters ccw-form"
        onSubmit={search}
      >

        <label>Tìm kiếm
          <input
            name="q"
            type="search"
            placeholder="ID, nội dung hoặc tác giả"
            maxLength={100}
            disabled={busy}
          />
        </label>

        <label>Trạng thái
          <select name="status" disabled={busy}>

            <option value="">Tất cả</option>

            {states.map(s=>
              <option key={s} value={s}>
                {s==='APPROVED'
                  ?'Đã đăng'
                  :statusLabels[s]}
              </option>
            )}

          </select>
        </label>

        <label>ID bài viết
          <input
            name="postId"
            placeholder="Nhập ID"
            inputMode="numeric"
            pattern="[1-9][0-9]{0,19}"
            maxLength={20}
            disabled={busy}
          />
        </label>

        <button
          type="submit"
          className="ccw-button ccw-primary"
          disabled={busy}
        >Tìm kiếm</button>

      </form>

      {notice&&
        <p role="status" className="ccw-success">
          Bình luận #{notice.id}: {notice.text}
        </p>
      }

      {loadError?

        <p role="alert" className="ccw-error">
          {loadError}
        </p>

      :!data?

        <p role="status">
          Đang tải bình luận...
        </p>

      :<>

        {!data.rows.length?

          <div className="cca-comment-empty">
            <h3>Không có bình luận</h3>
            <p>Không tìm thấy dữ liệu phù hợp.</p>
          </div>

        :<div className="cca-post-table-wrap">

          <table className="cca-post-table cca-comments-table">

            <thead>
              <tr>
                <th scope="col">Bình luận</th>
                <th scope="col">Bài viết</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thời gian</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>

            <tbody>

              {data.rows.map(row=>

                <tr key={row.id}>

                  <td>

                    <div className="cca-comment-person">

                      <AccountAvatar
                        userId={row.authorId}
                        name={
                          row.author||
                          'Tài khoản #'+row.authorId
                        }
                        size="md"
                      />

                      <div>

                        <strong>
                          {row.author||
                            'Tài khoản #'+row.authorId}
                        </strong>

                        <small>
                          #{row.id}
                          {row.parentId
                            ?' · Phản hồi #'+row.parentId
                            :''}
                        </small>

                      </div>

                    </div>

                    <p className="cca-comment-excerpt">
                      {row.content}
                    </p>

                  </td>

                  <td>
                    <strong>{row.postTitle}</strong>
                    <small>#{row.postId}</small>
                  </td>

                  <td>

                    <span
                      className="ccw-status"
                      data-state={row.status}
                    >
                      {row.status==='APPROVED'
                        ?'Đã đăng'
                        :statusLabels[row.status]}
                    </span>

                  </td>

                  <td>
                    <span>
                      {new Date(
                        row.createdAt
                      ).toLocaleDateString('vi-VN')}
                    </span>
                    <small>
                      {new Date(
                        row.createdAt
                      ).toLocaleTimeString('vi-VN')}
                    </small>
                  </td>

                  <td>

                    <button
                      type="button"
                      className="ccw-button ccw-outline"
                      disabled={busy}
                      aria-haspopup="dialog"
                      onClick={()=>void open(row,'DETAIL')}
                    >Quản lý</button>

                  </td>

                </tr>
              )}

            </tbody>

          </table>

        </div>}

        <div className="cca-post-paging">

          <span className="ccw-muted">
            Trang {pages.length+1} · 20 bình luận/trang
          </span>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy||pages.length===0}
            onClick={()=>{
              clear();
              setNotice(undefined);
              setPages(p=>p.slice(0,-1));
            }}
          >Trang trước</button>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy||!data.next}
            onClick={()=>{
              const next=data.next;

              if(!next)return;

              clear();
              setNotice(undefined);
              setPages(p=>[...p,next]);
            }}
          >Trang sau</button>

        </div>

      </>}

    </section>

    {selected&&

      <dialog
        ref={dialogRef}
        className="cca-comment-dialog"
        aria-labelledby="cca-comment-dialog-title"
        onCancel={e=>{
          e.preventDefault();

          if(!lock.current)clear();
        }}
      >

        <div className="cca-comment-dialog-head">

          <div>

            <span className="ccw-kicker">
              BÌNH LUẬN · #{selected.row.id}
            </span>

            <h2 id="cca-comment-dialog-title">
              {selected.action==='DETAIL'
                ?'Chi tiết bình luận'
                :labels[selected.action]}
            </h2>

          </div>

          <button
            type="button"
            className="cca-comment-close"
            aria-label="Đóng chi tiết"
            disabled={busy}
            onClick={clear}
          >×</button>

        </div>

        <div className="cca-comment-dialog-body">

          <div className="cca-comment-person">

            <AccountAvatar
              userId={selected.row.authorId}
              name={
                selected.row.author||
                'Tài khoản #'+selected.row.authorId
              }
              size="md"
            />

            <div>

              <strong>
                {selected.row.author||
                  'Tài khoản #'+selected.row.authorId}
              </strong>

              <small>
                {new Date(
                  selected.row.createdAt
                ).toLocaleString('vi-VN')}
              </small>

            </div>

            <span
              className="ccw-status"
              data-state={selected.row.status}
            >
              {selected.row.status==='APPROVED'
                ?'Đã đăng'
                :statusLabels[selected.row.status]}
            </span>

          </div>

          {error&&
            <p role="alert" className="ccw-error">
              {error}
            </p>
          }

          {selected.action==='EDIT'?

            <div className="ccw-form">

              <label>Nội dung bình luận

                <textarea
                  rows={5}
                  value={content}
                  maxLength={4000}
                  disabled={busy}
                  onChange={e=>setContent(e.target.value)}
                />

              </label>

              <small className="ccw-muted">
                {Array.from(content.trim()).length}/2000 ký tự
              </small>

            </div>

          :<div className="cca-comment-fulltext">
            {selected.row.content}
          </div>}

          <div className="cca-comment-context">

            <small>
              Bài viết gốc · #{selected.row.postId}
            </small>

            <strong>{selected.row.postTitle}</strong>

            <a href={'/posts/'+selected.row.postId}>
              Mở bài viết gốc
            </a>

            <small>
              Tác giả bình luận: #{selected.row.authorId}
            </small>

          </div>

          {selected.row.parentId&&

            <div className="cca-comment-context">

              <small>
                Phản hồi bình luận #{selected.row.parentId}
              </small>

              <p>
                {selected.row.parentContent??
                  'Không còn khả dụng'}
              </p>

            </div>
          }

          {selected.action==='DELETE'&&

            <div className="cca-comment-delete-warning">

              <strong>Xác nhận xóa vĩnh viễn</strong>

              <p>
                Bình luận và các phản hồi đủ điều kiện
                sẽ bị xóa khỏi database.
                Không thể khôi phục sau khi xóa.
              </p>

            </div>
          }

          {selected.action==='HIDE'&&

            <p className="ccw-muted">
              Bình luận sẽ không còn hiển thị công khai.
            </p>
          }

          {selected.action==='REQUEUE'&&

            <p className="ccw-muted">
              Đưa bình luận về chờ duyệt,
              chưa công khai trở lại.
            </p>
          }

          {review?.content.kind==='COMMENT'&&

            <div className="cca-comment-context">

              <strong>{review.content.postTitle}</strong>

              {review.content.ancestors.map(a=>
                <blockquote key={a.id}>{a.content}</blockquote>
              )}

              <p>{review.content.content}</p>

            </div>
          }

        </div>

        <footer className="cca-comment-dialog-footer">

          {selected.action==='DETAIL'?<>

            {selected.row.canManage&&

              <button
                type="button"
                className="ccw-button ccw-danger"
                disabled={busy}
                onClick={()=>void open(
                  selected.row,'DELETE'
                )}
              >Xóa vĩnh viễn</button>

            }

            <div className="cca-comment-footer-right">

              <button
                type="button"
                className="ccw-button ccw-outline"
                disabled={busy}
                onClick={clear}
              >Đóng</button>

              {selected.row.canManage&&

                ([
                  ...(selected.row.status==='APPROVED'
                    ?['HIDE']:[]),

                  ...(
                    selected.row.status==='HIDDEN'||
                    selected.row.status==='REJECTED'
                      ?['REQUEUE']:[]
                  ),

                  ...(selected.row.canReview
                    ?['APPROVE','REJECT']:[]),

                  'EDIT'

                ] as Action[]).map(action=>

                  <button
                    key={action}
                    type="button"
                    className={
                      'ccw-button '+
                      (action==='EDIT'
                        ?'ccw-primary'
                        :'ccw-outline')
                    }
                    disabled={busy}
                    onClick={()=>void open(
                      selected.row,action
                    )}
                  >{labels[action]}</button>

                )
              }

            </div>

          </>:<>

            <button
              type="button"
              className="ccw-button ccw-outline"
              disabled={busy}
              onClick={()=>void open(
                selected.row,'DETAIL'
              )}
            >Quay lại</button>

            <button
              type="button"
              className={
                'ccw-button '+
                (selected.action==='DELETE'
                  ?'ccw-danger':'ccw-primary')
              }
              disabled={
                busy||
                (
                  (
                    selected.action==='APPROVE'||
                    selected.action==='REJECT'
                  )&&!review
                )||
                (
                  selected.action==='EDIT'&&
                  (
                    !content.trim()||
                    content.trim()===selected.row.content||
                    Array.from(content.trim()).length>2000
                  )
                )
              }
              onClick={()=>void submit()}
            >
              {busy
                ?'Đang xử lý...'
                :selected.action==='DELETE'
                  ?'Xác nhận xóa'
                  :selected.action==='EDIT'
                    ?'Lưu chỉnh sửa'
                    :'Xác nhận'}
            </button>

          </>}

        </footer>

      </dialog>
    }

  </div>;
}