import {createPortal} from 'react-dom';
// ORG-SIMPLE.03.1-FIX-V3
// ORG-SIMPLE.03.1-FIX-V2

import {useEffect,useRef,useState} from 'react';

import {organizationApi}
  from '../../features/organizations/organization-api';

import OrganizationQuickCreate
  from './OrganizationQuickCreate';

import OrganizationRemoval
  from './OrganizationRemoval';

import './organization-action-menu.css';

type Action='create'|'remove'|null;

export default function OrganizationActionMenu({
  id,
  scope
}:{
  id:string;
  scope:string;
}){

  const [allowed,setAllowed]=useState(false);
  const [open,setOpen]=useState(false);
  const [action,setAction]=useState<Action>(null);

  const menuRef=useRef<HTMLDivElement>(null);
  const dropdownRef=useRef<HTMLDivElement>(null);

  const [position,setPosition]=useState<{
    left:number;
    width:number;
    top?:number;
    bottom?:number;
    maxHeight:number;
  }|null>(null);
  const triggerRef=useRef<HTMLButtonElement>(null);

  useEffect(()=>{

    const controller=new AbortController();

    setAllowed(false);
    setOpen(false);
    setAction(null);

    void organizationApi.detail(
      scope,id,controller.signal
    ).then(org=>{

      if(!controller.signal.aborted){

        setAllowed(
          org.id===id&&
          org.status==='APPROVED'
        );

      }

    }).catch(()=>{

      if(!controller.signal.aborted){
        setAllowed(false);
      }

    });

    return()=>controller.abort();

  },[id,scope]);

  useEffect(()=>{

    if(!open)return;

    function outside(event:PointerEvent){

      if(
        event.target instanceof Node&&
        !menuRef.current?.contains(event.target)&&
        !dropdownRef.current?.contains(event.target)
      ){
        setOpen(false);
      }

    }

    function escape(event:KeyboardEvent){

      if(event.key==='Escape'){
        setOpen(false);
        triggerRef.current?.focus();
      }

    }

    function closeOnResize(){
      setOpen(false);
    }

    function closeOnScroll(event:Event){

      if(
        event.target instanceof Node&&
        dropdownRef.current?.contains(event.target)
      )return;

      setOpen(false);

    }

    window.addEventListener('resize',closeOnResize);

    window.addEventListener(
      'scroll',closeOnScroll,true
    );

    document.addEventListener(
      'pointerdown',outside
    );

    document.addEventListener(
      'keydown',escape
    );

    return()=>{

      window.removeEventListener(
        'resize',closeOnResize
      );

      window.removeEventListener(
        'scroll',closeOnScroll,true
      );

      document.removeEventListener(
        'pointerdown',outside
      );

      document.removeEventListener(
        'keydown',escape
      );

    };

  },[open]);

  if(!allowed)return null;

  function choose(next:Action){

    setOpen(false);
    setAction(next);

  }

  return <>

    <div
      className="org-owner-menu"
      ref={menuRef}>

      <button
        ref={triggerRef}
        type="button"
        className="org-owner-more"
        aria-label="Thao tác quản lý tổ chức"
        aria-expanded={open}
        onClick={()=>{

          if(open){
            setOpen(false);
            return;
          }

          const rect=
            triggerRef.current?.getBoundingClientRect();

          if(!rect)return;

          const width=Math.min(
            250,
            window.innerWidth-24
          );

          const left=Math.max(
            12,
            Math.min(
              rect.right-width,
              window.innerWidth-width-12
            )
          );

          const below=
            window.innerHeight-rect.bottom-16;

          const above=rect.top-16;

          const upward=below<210&&above>below;

          setPosition({
            width,
            left,
            ...(upward
              ?{
                bottom:
                  window.innerHeight-rect.top+8
              }
              :{
                top:rect.bottom+8
              }),
            maxHeight:Math.max(
              0,
              upward?above:below
            )
          });

          setOpen(true);

        }}>

        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true">

          <circle cx="5" cy="12" r="2"/>
          <circle cx="12" cy="12" r="2"/>
          <circle cx="19" cy="12" r="2"/>

        </svg>

      </button>

      {open&&position&&createPortal(

        <div
          ref={dropdownRef}
          className="org-owner-dropdown org-owner-portal"
          style={position}>

          

          <button
            type="button"
            onClick={()=>choose('create')}>

            <svg viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true">

              <circle cx="12" cy="12" r="9"/>
              <path d="M8 12h8M12 8v8"/>

            </svg>

            Tạo chiến dịch

          </button>

          <hr/>

          <button
            type="button"
            className="org-owner-danger"
            onClick={()=>choose('remove')}>

            <svg viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true">

              <path d="M4 7h16M9 7V4h6v3"/>
              <path d="m6 7 1 13h10l1-13"/>
              <path d="M10 10v7M14 10v7"/>

            </svg>

            Xóa tổ chức

          </button>

        </div>,

        document.body

      )}

    </div>

    {action&&

      <section className="org-owner-action-panel">

        <div className="org-owner-panel-heading">

          <strong>
            {action==='create'
              ?'Tạo chiến dịch'
              :'Xóa tổ chức'}
          </strong>

          <button
            type="button"
            aria-label="Đóng"
            onClick={()=>setAction(null)}>

            ×

          </button>

        </div>

        {action==='create'?

          <OrganizationQuickCreate
            key={id+':create'}
            id={id}
            scope={scope}
            initialOpen
          />

          :<OrganizationRemoval
            key={id+':remove'}
            id={id}
            scope={scope}
          />

        }

      </section>

    }

  </>;

}