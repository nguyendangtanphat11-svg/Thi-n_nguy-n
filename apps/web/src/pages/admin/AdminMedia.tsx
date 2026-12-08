// FIX-ADMIN-009A
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AdminCenterLayout } from '../../layouts/AdminCenterLayout';
import { useAdminRead } from '../../features/admin/useAdminRead';
import { AdminImage } from '../../features/community/AdminPostInspection';
import { isId, loadPostVideo, request, workspaceApi } from '../../features/community/workspace-api';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';
import '../../features/admin/admin-media.css';

const states=['PENDING','APPROVED','HIDDEN','REJECTED'] as const;
type Status=typeof states[number];
type Action='DETAIL'|'REVIEW'|'HIDE'|'DELETE'|'REQUEUE';
type Decision='APPROVE'|'REJECT';
const labels:Record<Action,string>={DETAIL:'Chi tiết',REVIEW:'Kiểm duyệt',HIDE:'Ẩn',DELETE:'Xóa vĩnh viễn',REQUEUE:'Khôi phục'};
const statusLabels:Record<Status,string>={PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',HIDDEN:'Đã ẩn',REJECTED:'Từ chối'};
const decisionLabels:Record<Decision,string>={APPROVE:'Phê duyệt',REJECT:'Từ chối'};
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function status(v:unknown):v is Status{return states.some(s=>s===v);}
function validHash(v:unknown):v is string{return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function parse(value:unknown){
  if(!record(value)||!Array.isArray(value.items)||!(value.nextCursor===null||isId(value.nextCursor)))throw createInvalidResponseError();
  const items=value.items.map((r:unknown)=>{
    if(!record(r)||!isId(r.id)||!isId(r.postId)||!isId(r.mediaId)||!isId(r.ownerId)||!(r.owner===null||typeof r.owner==='string')||
      typeof r.originalName!=='string'||typeof r.postTitle!=='string'||typeof r.sizeBytes!=='string'||!/^\d{1,20}$/.test(r.sizeBytes)||
      (r.mimeType!=='image/jpeg'&&r.mimeType!=='image/png'&&r.mimeType!=='video/mp4')||!status(r.status)||
      (r.visibility!=='PUBLIC'&&r.visibility!=='PRIVATE')||typeof r.createdAt!=='string'||!Number.isFinite(Date.parse(r.createdAt))||!validHash(r.revision))throw createInvalidResponseError();
    return {id:r.id,postId:r.postId,mediaId:r.mediaId,ownerId:r.ownerId,owner:r.owner,originalName:r.originalName,postTitle:r.postTitle,
      mime:r.mimeType,size:r.sizeBytes,status:r.status,visibility:r.visibility,created:r.createdAt,revision:r.revision};
  });
  return {items,next:value.nextCursor};
}
type Row=ReturnType<typeof parse>['items'][number];
type Review={token:string;expiresAt:string;allowed:Decision[];src:string;video:boolean};
function reviewFields(v:unknown,row:Row){
  if(!record(v)||v.id!==row.mediaId||v.status!==row.status||!validHash(v.snapshotToken)||typeof v.expiresAt!=='string'||!Number.isFinite(Date.parse(v.expiresAt))||
    !Array.isArray(v.allowedDecisions)||!v.allowedDecisions.length||!v.allowedDecisions.every(d=>d==='APPROVE'||d==='REJECT'))throw createInvalidResponseError();
  return {token:v.snapshotToken,expiresAt:v.expiresAt,allowed:v.allowedDecisions as Decision[]};
}
function sizeLabel(v:string){const n=Number(v);return n>=1048576?(n/1048576).toLocaleString('vi-VN',{maximumFractionDigits:2})+' MB':n>=1024?(n/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})+' KB':v+' byte';}
function MediaList({scope}:{scope:string}){
  const [pages,setPages]=useState<string[]>([]),[filters,setFilters]=useState('');
  const cursor=pages.at(-1);
  const {data,error:loadError,retry}=useAdminRead(scope,'/moderation/media?limit=20&'+filters+(cursor?'&cursor='+cursor:''),parse);
  const [selected,select]=useState<{row:Row;action:Action}>(),[review,setReview]=useState<Review>(),[ready,setReady]=useState(false),[dimensions,setDimensions]=useState('');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState<{id:string;mediaId:string;text:string}>();
  const lock=useRef(false),controller=useRef<AbortController|null>(null),objectUrl=useRef('');
  useEffect(()=>()=>{controller.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);},[]);
  const dialogRef=useRef<HTMLDialogElement>(null);
  const selectedId=selected?.row.id;

  useEffect(()=>{

    const dialog=dialogRef.current;

    if(!selectedId||!dialog)return;

    if(!dialog.open){
      dialog.showModal();
    }

    return ()=>{
      if(dialog.open){
        dialog.close();
      }
    };

  },[selectedId]);

  function clear(){controller.current?.abort();controller.current=null;if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current='';}select(undefined);setReview(undefined);setReady(false);setDimensions('');setError('');}
  function search(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current)return;const form=new FormData(e.currentTarget),params=new URLSearchParams();for(const name of ['q','status','type','visibility']){const value=String(form.get(name)??'').trim();if(value)params.set(name,value);}clear();setNotice(undefined);setPages([]);setFilters(params.toString());retry();}
  async function open(row:Row,action:Action){
    if(lock.current)return;const same=selected?.row.id===row.id&&selected.action===action;clear();setNotice(undefined);if(same)return;
    select({row,action});if(action!=='REVIEW')return;
    const a=new AbortController();controller.current=a;lock.current=true;setBusy(true);
    try{
      if(row.mime==='video/mp4'){
        // Download through the authorized endpoint, then bind it to the server snapshot.
        const blob=await loadPostVideo(scope,row.postId,row.mediaId,true,a.signal);
        if(!globalThis.crypto?.subtle)throw new Error('Trình duyệt cần HTTPS hoặc localhost để kiểm tra video.');
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
        if(a.signal.aborted)return;
        const raw=await request('/moderation/media/'+row.mediaId+'/video-review',scope,'POST',{},a.signal);
        if(!record(raw)||raw.sha256!==hash)throw new Error('Video đã thay đổi. Vui lòng làm mới danh sách.');
        const fields=reviewFields(raw,row);if(a.signal.aborted)return;
        const src=URL.createObjectURL(blob);objectUrl.current=src;setReview({...fields,src,video:true});
      }else{
        const raw=await workspaceApi.review(scope,{kind:'MEDIA',id:row.mediaId});if(a.signal.aborted)return;
        if(raw.content.kind!=='MEDIA'||raw.content.purpose!=='POST'||raw.content.mimeType!==row.mime)throw createInvalidResponseError();
        setReview({...reviewFields(raw,row),src:`data:${raw.content.mimeType};base64,${raw.content.imageBase64}`,video:false});
      }
    }catch(e){if(!a.signal.aborted)setError(e instanceof Error&&(e.message.startsWith('Video đã')||e.message.startsWith('Trình duyệt cần'))?e.message:getApiErrorMessage(e));}
    finally{lock.current=false;if(!a.signal.aborted)setBusy(false);}
  }
  async function apply(decision?:Decision){
    if(!selected||selected.action==='DETAIL'||lock.current)return;
    const {row,action}=selected;
    if(action==='REVIEW'&&(!review||!ready||!decision||!review.allowed.includes(decision)||Date.parse(review.expiresAt)<=Date.now())){setError('Bản xem trước không còn hợp lệ. Hãy đóng và mở lại kiểm duyệt.');return;}
    lock.current=true;setBusy(true);setError('');
    try{
      if(action==='REVIEW'&&review&&decision){await workspaceApi.decide(scope,{kind:'MEDIA',id:row.mediaId,decision,snapshotToken:review.token,reason:'ADMIN '+decisionLabels[decision].toLowerCase()+' media'});}
      else if(action==='HIDE'||action==='DELETE'||action==='REQUEUE'){
        const raw=await request('/moderation/media/'+row.mediaId+'/manage',scope,'POST',{postId:row.postId,action,revision:row.revision});
        const expected=action==='DELETE'?'DELETED':action==='HIDE'?'HIDDEN':'PENDING';
        if(!record(raw)||raw.id!==row.mediaId||raw.status!==expected)throw createInvalidResponseError();

        if(action==='DELETE'&&raw.storageCleanup!=='DONE'){
          setNotice({
            id:row.id,
            mediaId:row.mediaId,
            text:'Đã xóa khỏi database. Tệp lưu trữ còn cần được xử lý.'
          });
          clear();
          retry();
          return;
        }
      }else return;
      setNotice({id:row.id,mediaId:row.mediaId,text:(decision?decisionLabels[decision]:labels[action])+' thành công.'});clear();retry();
    }catch(e){setError(getApiErrorMessage(e)+' Hãy làm mới danh sách nếu kết quả chưa rõ.');if(action==='REVIEW')setReady(false);}
    finally{lock.current=false;setBusy(false);}
  }
  function page(next:string[]){clear();setNotice(undefined);setPages(next);}
  return <div className="ccw-stack cca-media-manager">

    <header className="cca-overview-head">

      <span className="ccw-kicker">
        QUẢN LÝ NỘI DUNG
      </span>

      <h1>Quản lý hình ảnh và video</h1>

      <p>
        Quản lý hình ảnh, video và tệp đính kèm bài viết.
      </p>

    </header>

    <section className="ccw-panel ccw-stack">

      <div className="ccw-section-head">

        <h2>Danh sách tệp đính kèm</h2>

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
        className="cca-media-filters ccw-form"
        onSubmit={search}
      >

        <label>Tìm kiếm
          <input
            type="search"
            name="q"
            maxLength={100}
            placeholder="ID, tên tệp hoặc bài viết"
            disabled={busy}
          />
        </label>

        <label>Loại tệp
          <select name="type" disabled={busy}>
            <option value="">Tất cả</option>
            <option value="IMAGE">Hình ảnh</option>
            <option value="VIDEO">Video</option>
          </select>
        </label>

        <label>Trạng thái
          <select name="status" disabled={busy}>
            <option value="">Tất cả</option>

            {states.map(s=>
              <option key={s} value={s}>
                {statusLabels[s]}
              </option>
            )}

          </select>
        </label>

        <label>Quyền hiển thị
          <select name="visibility" disabled={busy}>
            <option value="">Tất cả</option>
            <option value="PUBLIC">Công khai</option>
            <option value="PRIVATE">Riêng tư</option>
          </select>
        </label>

        <button
          type="submit"
          className="ccw-button ccw-primary"
          disabled={busy}
        >Tìm kiếm</button>

      </form>

      {notice&&

        <p role="status" className="ccw-success">
          Tệp #{notice.mediaId}: {notice.text}
        </p>

      }

      {loadError?

        <p role="alert" className="ccw-error">
          {loadError}
        </p>

      :!data?

        <p role="status">
          Đang tải hình ảnh và video...
        </p>

      :<>

        {!data.items.length?

          <div className="cca-media-empty">

            <h3>Không có tệp đính kèm</h3>

            <p>Không tìm thấy dữ liệu phù hợp.</p>

          </div>

        :<div className="cca-post-table-wrap">

          <table className="cca-post-table cca-media-table">

            <thead>

              <tr>
                <th scope="col">Tệp đính kèm</th>
                <th scope="col">Người tải</th>
                <th scope="col">Bài viết</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Ngày tải</th>
                <th scope="col">Thao tác</th>
              </tr>

            </thead>

            <tbody>

              {data.items.map(row=>

                <tr key={row.id}>

                  <td>

                    <div className="cca-media-file">

                      <span
                        className="cca-media-file-icon"
                        aria-hidden="true"
                      >
                        {row.mime==='video/mp4'?'▶':'▧'}
                      </span>

                      <div>

                        <strong>{row.originalName}</strong>

                        <small>
                          #{row.mediaId} · {sizeLabel(row.size)}
                        </small>

                        <small>{row.mime}</small>

                      </div>

                    </div>

                  </td>

                  <td>

                    <strong>
                      {row.owner??'Tài khoản #'+row.ownerId}
                    </strong>

                    <small>#{row.ownerId}</small>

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
                      {statusLabels[row.status]}
                    </span>

                    <small>
                      {row.visibility==='PUBLIC'
                        ?'Công khai'
                        :'Riêng tư'}
                    </small>

                  </td>

                  <td>

                    {new Date(
                      row.created
                    ).toLocaleDateString('vi-VN')}

                    <small>
                      {new Date(
                        row.created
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
            Trang {pages.length+1} · 20 tệp/trang
          </span>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy||!pages.length}
            onClick={()=>page(pages.slice(0,-1))}
          >Trang trước</button>

          <button
            type="button"
            className="ccw-button ccw-outline"
            disabled={busy||!data.next}
            onClick={()=>{
              if(data.next){
                page([...pages,data.next]);
              }
            }}
          >Trang sau</button>

        </div>

      </>}

    </section>

    {selected&&

      <dialog
        ref={dialogRef}
        className="cca-media-dialog"
        aria-labelledby="cca-media-dialog-title"
        onCancel={e=>{
          e.preventDefault();

          if(!lock.current){
            clear();
          }
        }}
      >

        <header className="cca-media-dialog-header">

          <div>

            <span className="ccw-kicker">
              MEDIA · #{selected.row.mediaId}
            </span>

            <h2 id="cca-media-dialog-title">

              {selected.action==='DETAIL'
                ?'Chi tiết tệp đính kèm'
                :selected.action==='DELETE'
                  ?'Xóa vĩnh viễn'
                  :labels[selected.action]}

            </h2>

          </div>

          <button
            type="button"
            className="cca-media-close"
            aria-label="Đóng chi tiết"
            disabled={busy}
            onClick={clear}
          >×</button>

        </header>

        <div className="cca-media-dialog-body">

          <section className="cca-media-viewer">

            <div className="cca-media-viewer-content">

              {selected.action==='REVIEW'?

                review?

                  <>

                    {review.video?

                      <video
                        src={review.src}
                        controls
                        playsInline
                        preload="metadata"
                        onLoadedData={e=>{
                          setReady(true);
                          setDimensions(
                            e.currentTarget.videoWidth+
                            ' × '+
                            e.currentTarget.videoHeight+
                            ' px'
                          );
                        }}
                        onError={()=>{
                          setReady(false);
                          setError('Không thể phát video.');
                        }}
                      />

                    :<img
                        src={review.src}
                        alt={selected.row.originalName}
                        onLoad={e=>{
                          setReady(true);
                          setDimensions(
                            e.currentTarget.naturalWidth+
                            ' × '+
                            e.currentTarget.naturalHeight+
                            ' px'
                          );
                        }}
                        onError={()=>{
                          setReady(false);
                          setError('Không thể mở hình ảnh.');
                        }}
                      />
                    }

                  </>

                :<p role="status">
                  {busy
                    ?'Đang tải bản xem trước...'
                    :'Không có bản xem trước.'}
                </p>

              :<AdminImage
                key={selected.row.revision}
                scope={scope}
                postId={selected.row.postId}
                mediaId={selected.row.mediaId}
              />}

            </div>

            <div className="cca-media-viewer-caption">

              {selected.row.originalName}

              {dimensions&&<small>{dimensions}</small>}

            </div>

          </section>

          <section className="cca-media-information">

            <div className="ccw-section-head">

              <h3>Thông tin tệp</h3>

              <span
                className="ccw-status"
                data-state={selected.row.status}
              >
                {statusLabels[selected.row.status]}
              </span>

            </div>

            <dl className="cca-media-facts">

              <dt>Tên tệp</dt>
              <dd>{selected.row.originalName}</dd>

              <dt>Loại tệp</dt>
              <dd>{selected.row.mime}</dd>

              <dt>Dung lượng</dt>
              <dd>{sizeLabel(selected.row.size)}</dd>

              <dt>Người tải</dt>

              <dd>
                {selected.row.owner??
                  'Tài khoản #'+selected.row.ownerId}
              </dd>

              <dt>ID người tải</dt>
              <dd>#{selected.row.ownerId}</dd>

              <dt>Quyền hiển thị</dt>

              <dd>
                {selected.row.visibility==='PUBLIC'
                  ?'Công khai'
                  :'Riêng tư'}
              </dd>

              <dt>Ngày tải lên</dt>

              <dd>
                {new Date(
                  selected.row.created
                ).toLocaleString('vi-VN')}
              </dd>

            </dl>

            <div className="cca-media-post-link">

              <small>
                Bài viết gốc · #{selected.row.postId}
              </small>

              <strong>{selected.row.postTitle}</strong>

              <a
                href={'/posts/'+selected.row.postId}
                target="_blank"
                rel="noopener noreferrer"
              >Mở bài viết gốc</a>

            </div>

            {error&&

              <p role="alert" className="ccw-error">
                {error}
              </p>

            }

            {selected.action==='DELETE'&&

              <div className="cca-media-delete-warning">

                <strong>Xác nhận xóa vĩnh viễn</strong>

                <p>
                  Bản ghi sẽ bị xóa nếu đủ điều kiện.
                  Tệp lưu trữ được xử lý theo API hiện có.
                  Không thể khôi phục bản ghi sau khi xóa.
                </p>

              </div>
            }

            {selected.action==='HIDE'&&

              <p className="ccw-muted">
                Ẩn tệp khỏi nội dung công khai.
                Bài viết có thể bị ảnh hưởng.
              </p>
            }

            {selected.action==='REQUEUE'&&

              <p className="ccw-muted">
                Đưa tệp về chờ duyệt,
                chưa hiển thị công khai trở lại.
              </p>
            }

            {selected.action==='REVIEW'&&

              <p className="ccw-muted">
                Xem nội dung trước khi đưa ra quyết định.
              </p>
            }

          </section>

        </div>

        <footer className="cca-media-dialog-footer">

          {selected.action==='DETAIL'?<>

            <button
              type="button"
              className="ccw-button ccw-danger"
              disabled={busy}
              onClick={()=>void open(
                selected.row,'DELETE'
              )}
            >Xóa vĩnh viễn</button>

            <div className="cca-media-footer-right">

              {selected.row.status==='APPROVED'&&

                <button
                  type="button"
                  className="ccw-button ccw-outline"
                  disabled={busy}
                  onClick={()=>void open(
                    selected.row,'HIDE'
                  )}
                >Ẩn tệp</button>
              }

              {(
                selected.row.status==='HIDDEN'||
                selected.row.status==='REJECTED'
              )&&

                <button
                  type="button"
                  className="ccw-button ccw-outline"
                  disabled={busy}
                  onClick={()=>void open(
                    selected.row,'REQUEUE'
                  )}
                >Đưa về chờ duyệt</button>
              }

              {selected.row.status==='PENDING'&&

                <button
                  type="button"
                  className="ccw-button ccw-outline"
                  disabled={busy}
                  onClick={()=>void open(
                    selected.row,'REVIEW'
                  )}
                >Xử lý tệp chờ duyệt</button>
              }

              <button
                type="button"
                className="ccw-button ccw-primary"
                disabled={busy}
                onClick={clear}
              >Đóng</button>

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

            <div className="cca-media-footer-right">

              {selected.action==='REVIEW'?

                review?.allowed.map(decision=>

                  <button
                    key={decision}
                    type="button"
                    className={
                      'ccw-button '+
                      (decision==='REJECT'
                        ?'ccw-danger'
                        :'ccw-primary')
                    }
                    disabled={busy||!ready}
                    onClick={()=>void apply(decision)}
                  >
                    {decisionLabels[decision]}
                  </button>

                )

              :<button
                  type="button"
                  className={
                    'ccw-button '+
                    (selected.action==='DELETE'
                      ?'ccw-danger'
                      :'ccw-primary')
                  }
                  disabled={busy}
                  onClick={()=>void apply()}
                >

                  {busy
                    ?'Đang xử lý...'
                    :selected.action==='DELETE'
                      ?'Xác nhận xóa'
                      :'Xác nhận'}

                </button>
              }

            </div>

          </>}

        </footer>

      </dialog>
    }

  </div>;
}

export default function AdminMedia({match,auth}:{match:RouteMatch;auth:AuthState}){
  return <AdminCenterLayout match={match} auth={auth}>{auth.status==='authenticated'&&<MediaList key={auth.sessionId} scope={auth.sessionId}/>}</AdminCenterLayout>;
}
