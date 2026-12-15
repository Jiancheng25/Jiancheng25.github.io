(() => {
  'use strict';
  const messages = {
    zh:{title:'成绩报告（PDF）',password:'访问密码',hint:'提示：我的手机号',unlock:'解锁成绩报告',cancel:'取消并清空',open:'打开成绩报告（PDF） ↗',privacy:'密码仅在本机用于解密，不会上传或保存。每次查看都需要重新输入。',loading:'正在加载加密报告…',busy:'正在本机解密，请稍候…',wrong:'密码不正确，请重试。',ready:'已解锁。请点击下方按钮打开 PDF（兼容弹窗拦截）。',network:'报告加载失败，请关闭后重试。',damaged:'报告文件无法读取，请稍后重试。',unsupported:'当前浏览器不支持安全解密，请使用新版浏览器通过 HTTPS 访问。'},
    en:{title:'Score report (PDF)',password:'Access password',hint:'Hint: My phone number',unlock:'Unlock score report',cancel:'Cancel and clear',open:'Open score report (PDF) ↗',privacy:'Your password is used locally for decryption and is never uploaded or saved. Enter it again for every visit.',loading:'Loading encrypted report…',busy:'Decrypting locally. Please wait…',wrong:'Incorrect password. Please try again.',ready:'Unlocked. Select the button below to open the PDF (works with popup blockers).',network:'Could not load the report. Close and try again.',damaged:'The report file could not be read. Please try again later.',unsupported:'Secure decryption is unavailable. Use a modern browser over HTTPS.'}
  };
  const $ = s => document.querySelector(s), input = $('#cet-password'), submit = $('#cet-submit'), form = $('#cet-unlock-form'), link = $('#cet-open-pdf');
  const params = new URLSearchParams(location.search), exam = params.get('exam') === 'cet4' ? 'CET-4' : 'CET-6';
  let lang = params.get('lang') === 'en' ? 'en' : 'zh', state = 'loading', encrypted, url, generation = 0;
  function render() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    $('#title').textContent = `${exam} · ${messages[lang].title}`;
    document.querySelectorAll('[data-text]').forEach(el => el.textContent = messages[lang][el.dataset.text]);
    document.querySelectorAll('[data-lang]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.lang === lang)));
    $('#status').textContent = messages[lang][state] || '';
  }
  function announce(next) { state = next; render(); }
  function clear() { generation++; input.value = ''; encrypted = null; if (url) URL.revokeObjectURL(url); url = null; link.removeAttribute('href'); link.hidden = true; }
  function close() { clear(); parent.postMessage('close', '*'); }
  $('#cet-cancel').addEventListener('click', close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); close(); } });
  window.addEventListener('pagehide', clear);
  document.querySelectorAll('[data-lang]').forEach(el => el.addEventListener('click', () => { lang = el.dataset.lang; render(); }));
  window.addEventListener('message', event => {
    if (event.source !== parent) return;
    if (event.data?.error) { announce('network'); return; }
    if (!(event.data?.encrypted instanceof ArrayBuffer) || encrypted) return;
    encrypted = new Uint8Array(event.data.encrypted);
    if (encrypted.length < 45) { announce('damaged'); return; }
    submit.disabled = false; announce(''); input.focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !input.value || !encrypted) return;
    if (!crypto.subtle) { input.value = ''; announce('unsupported'); return; }
    const current = ++generation;
    let password = new TextEncoder().encode(input.value), plaintext;
    input.value = ''; submit.disabled = true; announce('busy');
    try {
      const material = await crypto.subtle.importKey('raw', password, 'PBKDF2', false, ['deriveKey']);
      password.fill(0); password = null;
      const key = await crypto.subtle.deriveKey({name:'PBKDF2',salt:encrypted.slice(0,16),iterations:1000000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
      try { plaintext = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:encrypted.slice(16,28),tagLength:128},key,encrypted.slice(28))); }
      catch (_) { if (current === generation) { announce('wrong'); input.focus(); } return; }
      if (current !== generation) return;
      if (new TextDecoder().decode(plaintext.slice(0,5)) !== '%PDF-') { announce('damaged'); return; }
      url = URL.createObjectURL(new Blob([plaintext],{type:'application/pdf'}));
      link.href = url; link.hidden = false; form.hidden = true; announce('ready'); link.focus();
    } catch (_) { if (current === generation) announce('damaged'); }
    finally { password?.fill(0); plaintext?.fill(0); if (current === generation) submit.disabled = false; }
  });
  render(); parent.postMessage('ready', '*');
})();
