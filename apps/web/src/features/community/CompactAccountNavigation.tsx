import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import './compact-account-navigation.css';

type Props = Record<string, unknown> & { children?: ReactNode };
type El = ReactElement<Props>;
type Kind = 'settings' | 'shortcuts' | 'more';
const settings = new Set(['Quyền riêng tư hồ sơ','Tài khoản đã chặn','Cài đặt & bảo mật','Cài đặt và bảo mật']);
const shortcuts = new Set(['Chỉnh sửa hồ sơ','Bạn bè','Bài viết của tôi','Trang chủ giới thiệu']);
const more = new Set(['Người theo dõi','Đang theo dõi','Đã lưu','Quyền riêng tư','Đã chặn']);
const primary = new Set(['Bài viết','Giới thiệu','Hình ảnh','Video','Bạn bè']);
function flat(nodes: ReactNode): ReactNode[] {
  return Children.toArray(nodes).flatMap(n => isValidElement<Props>(n) && n.type === Fragment ? flat(n.props.children) : [n]);
}
function words(nodes: ReactNode): string {
  return flat(nodes).map(n => typeof n === 'string' || typeof n === 'number' ? String(n) : isValidElement<Props>(n) ? words(n.props.children) : '').join(' ').replace(/\s+/g,' ').trim();
}
function label(n: El): string {
  const child = words(n.props.children);
  return child || (typeof n.props.label === 'string' ? n.props.label.trim() : '');
}
function action(n: El) {
  return n.type === 'a' || n.type === 'button' || (typeof n.type !== 'string' && (typeof n.props.href === 'string' || typeof n.props.onClick === 'function'));
}
function passive(n: El) {
  return typeof n.type === 'string' && ['div','section','nav'].includes(n.type) && !Object.keys(n.props).some(k=>/^on[A-Z]/.test(k) || k==='role' || k==='dangerouslySetInnerHTML');
}
function active(n: El) {
  return n.props['aria-selected']===true || n.props['aria-selected']==='true' || n.props['aria-pressed']===true || n.props['aria-pressed']==='true' || ['page','true','location'].includes(String(n.props['aria-current'])) || (typeof n.props.className==='string' && /(?:^|\s)(?:active|is-active|selected|[\w-]+--active)(?:\s|$)/.test(n.props.className)) || n.props['data-active']===true || n.props['data-active']==='true';
}
function Group({kind,items}:{kind:Kind;items:El[]}) {
  const selected=items.find(active);
  const title=kind==='settings'?'Cài đặt & bảo mật':kind==='shortcuts'?'Lối tắt khác':selected?`Thêm · ${label(selected)}`:'Thêm';
  return <details className={`ccr7-group ccr7-${kind}`} data-active={Boolean(selected)}>
    <summary>{title}<span aria-hidden="true" className="ccr7-chevron"/></summary>
    <div className="ccr7-group-items">{items.map((n,i)=>cloneElement(n,{key:n.key??i}))}</div>
  </details>;
}
// Existing action elements are reused, including their handlers, auth gates and hrefs.
export function CompactAccountItems({children}:{children?:ReactNode}) {
  const root=flat(children);
  const buckets:Record<'settings'|'shortcuts',El[]>={settings:[],shortcuts:[]};
  let hasProfile=false;
  function classify(n:El):'settings'|'shortcuts'|undefined {
    if(!action(n))return;
    const l=label(n);
    if(settings.has(l))return 'settings';
    if(shortcuts.has(l))return 'shortcuts';
  }
  function inspect(nodes:ReactNode[]) {
    for(const n of nodes) if(isValidElement<Props>(n)) {
      if(action(n)&&label(n)==='Xem trang cá nhân')hasProfile=true;
      const k=classify(n);
      if(k)buckets[k].push(n);
      else if(passive(n))inspect(flat(n.props.children));
    }
  }
  inspect(root);
  // If the current project uses an unfamiliar component structure, preserve it.
  if(!hasProfile || buckets.settings.length<2 || buckets.shortcuts.length<2)return <>{children}</>;
  const seen=new Set<Kind>();
  function compact(nodes:ReactNode[]):ReactNode[] {
    return nodes.flatMap((n):ReactNode[]=>{
      if(!isValidElement<Props>(n))return [n];
      const k=classify(n);
      if(k){if(seen.has(k))return [];seen.add(k);return [<Group key={'ccr7-'+k} kind={k} items={buckets[k]}/>];}
      if(passive(n)){
        const before=flat(n.props.children), after=compact(before);
        if(before.length&&!after.length)return [];
        return [cloneElement(n,undefined,after)];
      }
      return [n];
    });
  }
  return <>{compact(root)}</>;
}
export function CompactProfileTabs({children}:{children?:ReactNode}) {
  const nodes=flat(children);
  const tabs=nodes.filter((n):n is El=>isValidElement<Props>(n)&&action(n));
  const extra=tabs.filter(n=>more.has(label(n)));
  if(extra.length<2 || tabs.filter(n=>primary.has(label(n))).length<3)return <>{children}</>;
  let inserted=false;
  return <>{nodes.flatMap((n):ReactNode[]=>{
    if(!isValidElement<Props>(n)||!extra.includes(n))return [n];
    if(inserted)return [];
    inserted=true;
    return [<Group key="ccr7-profile-more" kind="more" items={extra}/>];
  })}</>;
}
