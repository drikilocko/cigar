/**
 * Web camera & file access, built on the browser's own features only.
 *
 * - Phones: a real <input type="file" capture="environment"> clicked SYNCHRONOUSLY inside the
 *   tap (iOS Safari ignores pickers opened after an await or by a synthetic event) → the
 *   phone's camera app opens directly. Works on http too.
 * - Computers: `capture` is ignored there (it would only open the file explorer), so when a
 *   webcam is reachable (getUserMedia, secure context: localhost / https) a live camera
 *   window opens in the app: preview, shutter, switch camera, cancel.
 * Every photo comes back as a JPEG data URI, ≤ 1080 px (survives reloads, ~100 kB).
 */

const MAX = 1080;

const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

export function webcamAvailable() {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext !== false &&
    !!navigator.mediaDevices?.getUserMedia &&
    !coarse()
  );
}

/** Downscale any image source to a ≤1080 px JPEG data URI. */
function toJpeg(src: CanvasImageSource, w: number, h: number) {
  const k = Math.min(1, MAX / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext('2d')?.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

function fileToJpeg(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        resolve(toJpeg(img, img.naturalWidth, img.naturalHeight));
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/**
 * Opens the system picker NOW (call it directly from the press handler, before any await).
 * `camera`: phones open the camera app. Resolves with the photos (empty if cancelled).
 */
export function pickWithInput({ camera, multiple, max }: { camera: boolean; multiple: boolean; max: number }): Promise<string[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (multiple) input.multiple = true;
    if (camera) input.setAttribute('capture', 'environment');
    // Visually hidden but NOT display:none (some iOS versions refuse to open hidden inputs).
    Object.assign(input.style, { position: 'fixed', left: '-9999px', top: '0', width: '1px', height: '1px', opacity: '0' });
    let done = false;
    const finish = async () => {
      if (done) return;
      done = true;
      const files = Array.from(input.files ?? []).slice(0, max);
      input.remove();
      const out = (await Promise.all(files.map(fileToJpeg))).filter((u): u is string => !!u);
      resolve(out);
    };
    input.addEventListener('change', finish);
    input.addEventListener('cancel', finish);
    document.body.appendChild(input);
    input.click();
  });
}

/** Computer webcam: a live camera window inside the app. Resolves with one photo or []. */
export function captureWithWebcam(labels: { take: string; cancel: string; flip: string; denied: string }): Promise<string[]> {
  return new Promise((resolve) => {
    let stream: MediaStream | null = null;
    let facing: 'environment' | 'user' = 'environment';

    const wrap = document.createElement('div');
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    Object.assign(wrap.style, {
      position: 'fixed', inset: '0', zIndex: '1000', background: 'rgba(0,0,0,.86)',
      backdropFilter: 'blur(12px)', display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', gap: '18px', opacity: '0', transition: 'opacity .22s ease-out',
      fontFamily: 'IBMPlexMono_500Medium, ui-monospace, monospace',
    });
    const frame = document.createElement('div');
    Object.assign(frame.style, {
      width: 'min(92vw, 720px)', aspectRatio: '4 / 3', borderRadius: '28px', overflow: 'hidden',
      background: '#0b0907', border: '1px solid rgba(230,186,108,.25)', position: 'relative',
      transform: 'scale(.97)', transition: 'transform .28s cubic-bezier(.2,.8,.2,1)',
    });
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    Object.assign(video.style, { width: '100%', height: '100%', objectFit: 'cover', display: 'block' });
    const note = document.createElement('div');
    Object.assign(note.style, { position: 'absolute', inset: '0', display: 'none', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center', color: '#F6ECDF', fontSize: '15px', lineHeight: '22px' });
    frame.append(video, note);

    const bar = document.createElement('div');
    Object.assign(bar.style, { display: 'flex', gap: '14px', alignItems: 'center' });
    const btn = (text: string, gold: boolean) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      Object.assign(b.style, {
        height: '52px', padding: '0 24px', borderRadius: '26px', border: gold ? 'none' : '1px solid rgba(255,240,220,.18)',
        background: gold ? '#E6BA6C' : 'rgba(255,240,220,.08)', color: gold ? '#1A120B' : '#F6ECDF',
        font: 'inherit', fontSize: '15px', cursor: 'pointer', transition: 'transform .12s ease-out',
      });
      b.onpointerdown = () => (b.style.transform = 'scale(.96)');
      b.onpointerup = b.onpointerleave = () => (b.style.transform = '');
      return b;
    };
    const cancel = btn(labels.cancel, false);
    const flip = btn(labels.flip, false);
    const take = btn(labels.take, true);
    bar.append(cancel, flip, take);
    wrap.append(frame, bar);
    document.body.appendChild(wrap);
    requestAnimationFrame(() => {
      wrap.style.opacity = '1';
      frame.style.transform = 'none';
    });

    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    const close = (photos: string[]) => {
      stop();
      window.removeEventListener('keydown', onKey);
      wrap.style.opacity = '0';
      setTimeout(() => wrap.remove(), 220);
      resolve(photos);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close([]);
      if (e.key === 'Enter' || e.key === ' ') take.click();
    };
    window.addEventListener('keydown', onKey);

    const start = async () => {
      stop();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 } }, audio: false });
        video.srcObject = stream;
        note.style.display = 'none';
        take.disabled = false;
        take.style.opacity = '1';
      } catch {
        note.textContent = labels.denied;
        note.style.display = 'flex';
        take.disabled = true;
        take.style.opacity = '.4';
      }
    };
    cancel.onclick = () => close([]);
    flip.onclick = () => {
      facing = facing === 'environment' ? 'user' : 'environment';
      void start();
    };
    take.onclick = () => {
      if (!video.videoWidth) return;
      frame.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      close([toJpeg(video, video.videoWidth, video.videoHeight)]);
    };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) close([]);
    });
    void start();
  });
}
