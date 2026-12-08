import { useEffect, useRef, useState } from 'react';
import { toCanvas } from 'qrcode';

export function validateAuthenticatorUri(uri: string, secret: string): boolean {
  try {
    const url = new URL(uri);
    if (uri.length > 2048 || url.protocol !== 'otpauth:' || url.hostname !== 'totp' ||
        url.username || url.password || url.port || url.hash || url.pathname.length < 2 ||
        !/^[A-Z2-7]{32}$/.test(secret)) return false;
    const params = url.searchParams;
    const keys = ['secret', 'issuer', 'algorithm', 'digits', 'period'];
    if ([...params.keys()].some(key => !keys.includes(key)) ||
        keys.some(key => params.getAll(key).length !== 1)) return false;
    const issuer = params.get('issuer');
    const label = decodeURIComponent(url.pathname.slice(1));
    return params.get('secret') === secret && !!issuer && issuer.length <= 64 &&
      label.startsWith(issuer + ':') && label.length > issuer.length + 1 &&
      params.get('algorithm') === 'SHA1' && params.get('digits') === '6' &&
      params.get('period') === '30';
  } catch { return false; }
}

export function MfaSetupQr({ uri, secret }: { uri: string; secret: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const target = canvas.current;
    setFailed(false);
    if (!target || !validateAuthenticatorUri(uri, secret)) {
      setFailed(true);
      return;
    }
    // Render into a detached canvas first; stale async work must not redraw
    // the visible secret after the enrollment screen has been cleared.
    const temporary = document.createElement('canvas');
    const wipe = () => { temporary.width = 0; temporary.height = 0; };
    void toCanvas(temporary, uri, { width: 240, margin: 4, errorCorrectionLevel: 'M' })
      .then(() => {
        if (!active) return;
        target.width = temporary.width;
        target.height = temporary.height;
        const ctx = target.getContext('2d');
        if (!ctx) throw new Error('QR unavailable');
        ctx.drawImage(temporary, 0, 0);
      })
      .catch(() => { if (active) setFailed(true); })
      .finally(wipe);
    return () => {
      active = false;
      target.width = 0; target.height = 0;
      wipe();
    };
  }, [uri, secret]);
  return <div className="cc-mfa-qr">
    <canvas ref={canvas} hidden={failed} role="img" aria-label="Mã QR thiết lập Authenticator" />
    {failed && <p role="status">Không thể tạo QR. Sử dụng khóa thủ công bên dưới.</p>}
  </div>;
}
