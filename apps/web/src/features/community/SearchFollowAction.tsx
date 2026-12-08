import { useEffect, useRef, useState } from 'react';
import { Button, Modal } from '../../components/ui';
import { getApiErrorMessage } from '../../services/api-error';
import { changeRelationship, readRelationship, type Relationship } from './profile-relationships';
import { searchFollowAction } from './search-follow-state';

export function SearchFollowAction({ scope, userId, name, disabled, onSaved }: {
  scope: string; userId: string; name: string; disabled: boolean; onSaved: (following: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<Relationship | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const locked = useRef(false);
  const live = useRef(false);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    setState(null); setError(''); setBusy(true);
    void readRelationship(scope, userId, abort.signal).then(value => {
      if (!abort.signal.aborted) setState(value);
    }).catch(err => {
      if (!abort.signal.aborted) setError(getApiErrorMessage(err));
    }).finally(() => { if (!abort.signal.aborted) setBusy(false); });
    return () => abort.abort();
  }, [open, scope, userId, retry]);
  const action = searchFollowAction(state);
  function close() { if (!locked.current) { setOpen(false); setState(null); setError(''); setBusy(false); } }
  async function apply() {
    if (action === null || locked.current || busy) return;
    locked.current = true; setBusy(true); setError('');
    try {
      await changeRelationship(scope, userId, 'follow', action);
      if (live.current) { setOpen(false); onSaved(action); }
      window.dispatchEvent(new Event('community-relationship-updated'));
    } catch (err) {
      if (live.current) { setState(null); setError(getApiErrorMessage(err)); }
    } finally {
      locked.current = false;
      if (live.current) setBusy(false);
    }
  }
  return <>
    <Button size="sm" variant="outline" disabled={disabled} onClick={() => { setState(null); setError(''); setBusy(true); setOpen(true); }}>Quản lý theo dõi</Button>
    <Modal open={open} title="Quản lý theo dõi" onClose={close}>
      <p>{name}</p>
      {busy && <p role="status">Đang xử lý…</p>}
      {error && <p role="alert">{error}</p>}
      {state?.blocked && <p>Tài khoản này đang bị bạn chặn.</p>}
      {!busy && action !== null && <p>{action ? 'Theo dõi thành viên này?' : 'Bỏ theo dõi thành viên này?'}</p>}
      <div className="ccs-discovery-actions">
        <Button variant="outline" disabled={locked.current} onClick={close}>Đóng</Button>
        {error && !busy && <Button variant="outline" onClick={() => setRetry(v => v + 1)}>Kiểm tra lại</Button>}
        {action !== null && <Button loading={busy} onClick={() => void apply()}>{action ? 'Theo dõi' : 'Bỏ theo dõi'}</Button>}
      </div>
    </Modal>
  </>;
}
