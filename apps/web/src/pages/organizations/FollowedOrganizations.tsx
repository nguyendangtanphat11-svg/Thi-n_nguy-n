import {useEffect,useRef,useState} from 'react';
import {uniqueById} from '../../features/organizations/directory-items';
import {
  request,
  isId
} from '../../features/community/workspace-api';

import {
  getApiErrorMessage
} from '../../services/api-error';

import {
  OrganizationImage
} from './PublicOrganizationPage';

import './organization-public-v2.css';

type Organization={
  id:string;
  name:string;
  isTest:boolean;
  hasLogo:boolean;
  hasCover:boolean;
};

type Page={
  items:Organization[];
  nextCursor:string|null;
};

function parsePage(value:unknown):Page{

  if(!value||typeof value!=='object'){
    throw new Error('Invalid organization list');
  }

  const v=value as Record<string,unknown>;

  if(
    !Array.isArray(v.items)||
    v.items.length>20||
    (
      v.nextCursor!==null&&
      !isId(v.nextCursor)
    )
  ){
    throw new Error('Invalid organization page');
  }

  const items=v.items.map(item=>{

    if(
      !item||
      !isId(item.id)||
      typeof item.name!=='string'||
      typeof item.isTest!=='boolean'||
      typeof item.hasLogo!=='boolean'||
      typeof item.hasCover!=='boolean'
    ){
      throw new Error('Invalid organization');
    }

    return item as Organization;

  });

  return {
    items:uniqueById(items),
    nextCursor:v.nextCursor as string|null
  };
}

export default function FollowedOrganizations({
  scope
}:{
  scope:string;
}){

  const [search,setSearch]=useState('');
  const [query,setQuery]=useState('');

  const [cursor,setCursor]=useState<string|null>(
    null
  );

  const [history,setHistory]=useState<
    (string|null)[]
  >([]);

  const [revision,reload]=useState(0);

  const [page,setPage]=useState<Page>();

  const [loading,setLoading]=useState(true);

  const [busy,setBusy]=useState<string|null>(
    null
  );

  const [error,setError]=useState('');

  const [notice,setNotice]=useState('');

  const active=useRef<AbortController|null>(
    null
  );

  useEffect(()=>{

    const controller=new AbortController();

    const params=new URLSearchParams();

    if(query)params.set('q',query);

    if(cursor)params.set('cursor',cursor);

    setLoading(true);
    setPage(undefined);
    setError('');

    void request(
      '/me/followed-organizations?'+params.toString(),
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      const result=parsePage(value);

      if(!controller.signal.aborted){
        setPage(result);
      }

    }).catch(reason=>{

      if(!controller.signal.aborted){
        setError(getApiErrorMessage(reason));
      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return()=>controller.abort();

  },[scope,query,cursor,revision]);

  useEffect(()=>{

    return()=>{
      active.current?.abort();
      active.current=null;
    };

  },[]);

  async function unfollow(org:Organization){

    if(active.current)return;

    const controller=new AbortController();

    active.current=controller;

    setBusy(org.id);
    setNotice('');

    try{

      const result=await request(
        '/organizations/'+org.id+'/follow',
        scope,
        'DELETE',
        undefined,
        controller.signal
      ) as {
        organizationId?:string;
        following?:boolean;
      };

      if(
        result.organizationId!==org.id||
        result.following!==false
      ){
        throw new Error('Invalid unfollow response');
      }

      if(!controller.signal.aborted){

        setNotice(
          'Đã bỏ theo dõi '+org.name+'.'
        );

        setCursor(null);
        setHistory([]);

        reload(n=>n+1);
      }

    }catch(reason){

      if(!controller.signal.aborted){

        setNotice(
          getApiErrorMessage(reason)+
          ' Hãy kiểm tra lại danh sách.'
        );

        reload(n=>n+1);

      }

    }finally{

      if(active.current===controller){

        active.current=null;

        if(!controller.signal.aborted){
          setBusy(null);
        }

      }

    }
  }

  return <div className="orgv2 org-followed-page">

    <header className="org-followed-heading">
      <div>
        <h1>Tổ chức đang theo dõi</h1>

        <p>
          Khám phá những hoạt động và chiến dịch
          của các tổ chức bạn quan tâm.
        </p>

      </div>
    </header>

    <form
      className="orgv2-search"
      onSubmit={event=>{

        event.preventDefault();

        if(busy)return;

        setQuery(search.trim());

        setCursor(null);

        setHistory([]);

        reload(n=>n+1);

      }}>

      <input
        aria-label="Tìm tổ chức đang theo dõi"
        placeholder="Tìm tổ chức đang theo dõi..."
        maxLength={100}
        value={search}
        onChange={event=>
          setSearch(event.target.value)
        }
      />

      <button
        type="submit"
        className="orgv2-primary"
        disabled={!!busy}>
        Tìm kiếm
      </button>

    </form>

    {notice&&
      <p className="orgv2-panel" role="status">
        {notice}
      </p>}

    {loading&&
      <p className="orgv2-panel" role="status">
        Đang tải danh sách...
      </p>}

    {error&&
      <section className="orgv2-panel" role="alert">

        <p>{error}</p>

        <button
          type="button"
          className="orgv2-primary"
          onClick={()=>reload(n=>n+1)}>

          Thử lại

        </button>

      </section>}

    {!loading&&!error&&page&&<>

      {page.items.length===0

        ?<section className="orgv2-panel orgv5-empty">

          <strong>
            {query
              ?'Không tìm thấy tổ chức phù hợp'
              :'Chưa có tổ chức đang theo dõi trong trang này'}
          </strong>

          <p>
            Khám phá các tổ chức và nhấn Theo dõi
            để thêm vào danh sách.
          </p>

        </section>

        :<div className="org-followed-list">

          {page.items.map(org=>

            <article
              className="org-followed-card"
              key={org.id}>

              <a
                className="org-followed-link"
                href={'/organizations/'+org.id}>

                <div className="org-followed-avatar">

                  <OrganizationImage
                    id={org.id}
                    slot="logo"
                    scope={scope}
                    available={org.hasLogo}
                    fallback={
                      <span>
                        {org.name.slice(0,1)
                          .toLocaleUpperCase('vi')}
                      </span>
                    }
                  />

                </div>

                <div className="org-followed-info">

                  <h3>{org.name}</h3>

                  <small>
                    {org.isTest
                      ?'Tổ chức thử nghiệm'
                      :'Tổ chức thiện nguyện'}
                  </small>

                </div>

              </a>

              <button
                type="button"
                className="orgv5-share"
                disabled={!!busy}
                onClick={()=>void unfollow(org)}>

                {busy===org.id
                  ?'Đang xử lý...'
                  :'Bỏ theo dõi'}

              </button>

            </article>

          )}

        </div>
      }

      {(history.length>0||page.nextCursor)&&

        <nav
          className="org-followed-pagination"
          aria-label="Phân trang tổ chức">

          <button
            type="button"
            disabled={!history.length||!!busy}
            onClick={()=>{

              setCursor(
                history[history.length-1]??null
              );

              setHistory(
                previous=>previous.slice(0,-1)
              );

            }}>

            Trang trước

          </button>

          <span>
            Trang {history.length+1}
          </span>

          <button
            type="button"
            disabled={!page.nextCursor||!!busy}
            onClick={()=>{

              if(page.nextCursor){

                setHistory(
                  previous=>[...previous,cursor]
                );

                setCursor(page.nextCursor);

              }

            }}>

            Trang sau

          </button>

        </nav>
      }

    </>}

  </div>;

}
