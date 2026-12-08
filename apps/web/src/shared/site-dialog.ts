import './site-dialog.css';

type DialogKind =
  'confirm'|'success'|'error'|'info';

type DialogOptions = {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  kind?: DialogKind;
};

let queue:Promise<unknown>=Promise.resolve();

function showDialog(
  message:string,
  options:DialogOptions={}
):Promise<boolean>{

  return new Promise(resolve=>{

    const kind=options.kind??'confirm';
    const initialUrl=location.href;
    const previous=document.activeElement;
    const dialog=document.createElement('dialog');

    dialog.className='cc-site-dialog';
    dialog.dataset.kind=kind;

    const panel=document.createElement('div');
    panel.className='cc-dialog-panel';

    const symbol=document.createElement('div');
    symbol.className='cc-dialog-symbol';
    symbol.textContent=
      kind==='success'?'✓':
      kind==='error'?'!':'i';

    const title=document.createElement('h2');

    title.textContent=options.title??(
      kind==='confirm'?'Xác nhận thao tác':
      kind==='success'?'Thành công':
      kind==='error'?'Có lỗi xảy ra':
      'Thông báo'
    );

    const titleId='cc-dialog-title';
    title.id=titleId;

    dialog.setAttribute('aria-labelledby',titleId);

    const description=document.createElement('p');
    description.textContent=message;
    description.id='cc-dialog-description';

    dialog.setAttribute(
      'aria-describedby',description.id
    );

    const footer=document.createElement('div');
    footer.className='cc-dialog-footer';

    const cancel=document.createElement('button');
    cancel.type='button';
    cancel.className='cc-dialog-cancel';
    cancel.textContent=options.cancelText??'Hủy';

    const confirm=document.createElement('button');
    confirm.type='button';
    confirm.className='cc-dialog-confirm';

    confirm.textContent=options.confirmText??(
      kind==='confirm'?'Tiếp tục':'Đóng'
    );

    let finished=false;

    function finish(value:boolean){

      if(finished)return;
      finished=true;

      window.removeEventListener('popstate',onNavigate);
      window.removeEventListener('hashchange',onNavigate);

      if(dialog.open)dialog.close();

      dialog.remove();

      if(previous instanceof HTMLElement&&previous.isConnected){
        previous.focus();
      }

      resolve(value&&location.href===initialUrl);
    }

    function onNavigate(){
      finish(false);
    }

    cancel.onclick=()=>finish(false);
    confirm.onclick=()=>finish(true);

    dialog.addEventListener('cancel',event=>{
      event.preventDefault();
      finish(false);
    });

    dialog.addEventListener('close',()=>{
      finish(false);
    });

    if(kind==='confirm'){
      footer.append(cancel);
    }

    footer.append(confirm);

    panel.append(
      symbol,title,description,footer
    );

    dialog.append(panel);

    document.body.append(dialog);

    window.addEventListener('popstate',onNavigate);
    window.addEventListener('hashchange',onNavigate);

    try{
      dialog.showModal();

      // Focus the safer action first.
      if(kind==='confirm')cancel.focus();
      else confirm.focus();

    }catch{
      finish(false);
    }

  });

}

function enqueue(
  message:string,
  options:DialogOptions
):Promise<boolean>{

  const initialUrl=location.href;

  const task=queue.then(()=>{

    if(location.href!==initialUrl)return false;

    return showDialog(message,options);
  });

  queue=task.catch(()=>false);

  return task;
}

export function confirmDialog(
  message:string,
  options:DialogOptions={}
){

  return enqueue(message,{
    ...options,
    kind:'confirm'
  });

}

export async function showNotice(
  message:string,
  options:DialogOptions={}
){

  await enqueue(message,{
    ...options,
    kind:options.kind==='confirm'
      ?'info'
      :options.kind??'info'
  });

}