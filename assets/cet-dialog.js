(() => {
  'use strict';
  const dialog = document.createElement('dialog');
  dialog.id = 'cet-report-dialog';
  dialog.style.cssText = 'width:min(94vw,540px);margin:auto;padding:0;border:1px solid #9ac9ff;border-radius:16px;background:#142e56;color:white;max-height:94dvh';
  document.body.append(dialog);
  let frame, request, trigger;
  function clear() {
    request?.abort(); request = null;
    frame?.remove(); frame = null;
    dialog.replaceChildren();
    trigger?.focus();
  }
  function dismiss() { dialog.close(); clear(); }
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  window.addEventListener('pagehide', dismiss);
  window.addEventListener('message', async event => {
    if (!frame || event.source !== frame.contentWindow) return;
    if (event.data === 'close') { dismiss(); return; }
    if (event.data !== 'ready') return;
    const target = frame;
    try {
      const response = await fetch(`assets/documents/${trigger.dataset.cet}.bin`, {cache:'no-store', credentials:'omit', signal:request.signal});
      if (!response.ok) throw new Error('network');
      const encrypted = await response.arrayBuffer();
      if (frame === target) target.contentWindow.postMessage({encrypted}, '*', [encrypted]);
    } catch (_) { if (frame === target) target.contentWindow.postMessage({error:true}, '*'); }
  });
  document.querySelectorAll('[data-cet]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    if (dialog.open) dismiss();
    trigger = link;
    request = new AbortController();
    frame = document.createElement('iframe');
    frame.id = 'cet-unlock-frame';
    frame.title = '成绩报告解锁 / Unlock score report';
    // Opaque origin: homepage scripts cannot read the password or decrypted bytes.
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads');
    frame.style.cssText = 'display:block;width:100%;height:min(580px,88dvh);border:0';
    frame.src = `assets/cet-unlock.html?exam=${link.dataset.cet}&lang=${document.documentElement.lang.startsWith('en') ? 'en' : 'zh'}`;
    dialog.append(frame);
    dialog.showModal();
  }));
})();
