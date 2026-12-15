(() => {
  'use strict';
  const text = {
    zh: {title:'证书库',intro:'个人证书收藏，请输入密码解锁。',password:'访问密码',hint:'提示：我的手机号',unlock:'解锁证书',certificate:'南方科技大学实验室安全考试合格证书',lock:'重新锁定并清空',viewHint:'点击图片查看大图，按 Esc 关闭。',privacy:'密码仅在本机用于解密，不会上传或保存。刷新页面后需要重新解锁。',close:'关闭大图',busy:'正在本机解密，请稍候…',wrong:'密码不正确，请重试。',network:'证书加载失败，请检查网络连接后重试。',unsupported:'当前浏览器不支持安全解密，请使用新版浏览器通过 HTTPS 访问。',unlocked:'已解锁。',locked:'已重新锁定并清空。',damaged:'证书文件无法读取，请稍后重试。'},
    en: {title:'Certificate Library',intro:'A personal certificate collection. Enter the password to unlock.',password:'Access password',hint:'Hint: My phone number',unlock:'Unlock certificates',certificate:'SUSTech Laboratory Safety Examination Certificate',lock:'Lock and clear',viewHint:'Select the image to view full size. Press Esc to close.',privacy:'Your password is used locally for decryption and is never uploaded or saved. Refreshing locks this page again.',close:'Close full-size image',busy:'Decrypting locally. Please wait…',wrong:'Incorrect password. Please try again.',network:'Could not load the certificate. Check your connection and try again.',unsupported:'Secure decryption is unavailable. Use a modern browser over HTTPS.',unlocked:'Unlocked.',locked:'Locked and cleared.',damaged:'The certificate file could not be read. Please try again later.'}
  };
  const $ = selector => document.querySelector(selector);
  const form = $('#unlock-form'), input = $('#certificate-password'), submit = $('#unlock-button'), content = $('#certificate-content'), status = $('#status'), dialog = $('#image-dialog');
  let lang = 'zh', state = '', error = false, objectURL = null, generation = 0, request = null;
  function announce(key, isError = false) { state = key; error = isError; status.textContent = text[lang][key] || ''; status.dataset.error = String(error); }
  function setLanguage(next) {
    lang = next === 'en' ? 'en' : 'zh';
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = text[lang][el.dataset.i18n]; });
    document.querySelectorAll('[data-lang]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.lang === lang)));
    $('#certificate-image').alt = $('#large-image').alt = text[lang].certificate;
    $('#image-button').setAttribute('aria-label', text[lang].viewHint);
    status.textContent = text[lang][state] || '';
  }
  function lock(focus = true) {
    generation++;
    request?.abort(); request = null;
    dialog.close();
    $('#certificate-image').removeAttribute('src'); $('#large-image').removeAttribute('src');
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null; content.hidden = true; form.hidden = false; input.value = ''; submit.disabled = false;
    announce('locked'); if (focus) input.focus();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !input.value) return;
    if (!window.crypto?.subtle) { input.value = ''; announce('unsupported', true); return; }
    const current = ++generation;
    let passwordBytes = new TextEncoder().encode(input.value), plaintext = null;
    input.value = ''; submit.disabled = true; announce('busy');
    request = new AbortController();
    try {
      let encrypted;
      try {
        const response = await fetch('assets/certificates/lab-safety.bin', {cache:'no-store', credentials:'omit', signal:request.signal});
        if (!response.ok) throw new Error('fetch');
        encrypted = new Uint8Array(await response.arrayBuffer());
      } catch (failure) { if (current === generation) announce('network', true); return; }
      if (encrypted.length < 45) { announce('damaged', true); return; }
      const material = await crypto.subtle.importKey('raw', passwordBytes, 'PBKDF2', false, ['deriveKey']);
      passwordBytes.fill(0); passwordBytes = null;
      const key = await crypto.subtle.deriveKey({name:'PBKDF2',salt:encrypted.slice(0,16),iterations:1000000,hash:'SHA-256'}, material, {name:'AES-GCM',length:256}, false, ['decrypt']);
      try { plaintext = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:encrypted.slice(16,28),tagLength:128},key,encrypted.slice(28))); }
      catch (_) { if (current === generation) { announce('wrong', true); input.focus(); } return; }
      if (current !== generation) return;
      const png = [137,80,78,71,13,10,26,10];
      if (!png.every((byte,i) => plaintext[i] === byte)) { announce('damaged', true); return; }
      objectURL = URL.createObjectURL(new Blob([plaintext], {type:'image/png'}));
      $('#certificate-image').src = $('#large-image').src = objectURL;
      form.hidden = true; content.hidden = false; announce('unlocked'); $('#lock-button').focus();
    } catch (_) { if (current === generation) announce('damaged', true); }
    finally { passwordBytes?.fill(0); plaintext?.fill(0); if (current === generation) { submit.disabled = false; request = null; } }
  });
  $('#lock-button').addEventListener('click', () => lock());
  $('#image-button').addEventListener('click', () => dialog.showModal());
  $('#close-image').addEventListener('click', () => dialog.close());
  document.querySelectorAll('[data-lang]').forEach(el => el.addEventListener('click', () => setLanguage(el.dataset.lang)));
  window.addEventListener('pagehide', () => lock(false));
  window.addEventListener('pageshow', event => { if (event.persisted) lock(false); });
  let saved; try { saved = localStorage.getItem('jiancheng25-language'); } catch (_) {}
  setLanguage(new URLSearchParams(location.search).get('lang') || saved);
})();
