(() => {
  const endpoint = document.querySelector('meta[name="homepage-chat-endpoint"]')?.content;
  if (!endpoint || !window.HTMLDialogElement) return;

  const dialog = document.getElementById('homepage-chat');
  const avatar = document.querySelector('.profile-avatar');
  const bubble = document.getElementById('homepage-chat-bubble');
  const avatarButton = document.createElement('button');
  avatarButton.type = 'button';
  avatarButton.className = 'homepage-chat-avatar';
  avatarButton.dataset.homepageChat = '';
  avatarButton.setAttribute('aria-haspopup', 'dialog');
  avatarButton.setAttribute('aria-controls', dialog.id);
  avatarButton.append(...avatar.childNodes);
  avatar.append(avatarButton, bubble);
  bubble.hidden = false;

  const portrait = dialog.querySelector('.homepage-chat-portrait');
  const profileImage = avatarButton.querySelector('.avatar-img');
  if (profileImage) {
    const image = document.createElement('img');
    image.alt = '';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = profileImage.src;
    portrait.append(image);
  }
  const feed = dialog.querySelector('.homepage-chat-feed');
  const feedback = dialog.querySelector('.homepage-chat-feedback');
  const dots = feedback.querySelector('.homepage-chat-dots');
  const transcript = dialog.querySelector('[role="log"]');
  const status = dialog.querySelector('[role="status"]');
  const input = dialog.querySelector('textarea');
  const form = dialog.querySelector('form');
  const send = form.querySelector('[type="submit"]');
  const retry = dialog.querySelector('[data-chat-retry]');
  const close = dialog.querySelector('[data-chat-close]');
  const messages = [];
  let opener;
  let busy = false;
  let statusKey = '';
  send.disabled = true;

  const labels = {
    zh: {
      open: '点我开始聊天', title: '主页问答', close: '关闭聊天',
      byline: '王建成 · 主页 AI 助手',
      intro: '你好！想了解王建成的研究、论文或经历？',
      privacy: '会话随刷新清空，请勿输入隐私信息。',
      question: '问问主页 AI 助手', send: '发送', retry: '重试', you: '你', ai: 'AI 助手',
      log: '当前对话', pending: '正在等待回答',
      network: '连接问答服务失败。请检查网络后重试。',
      offline: '当前设备未联网。请联网后重试。',
      timeout: '等待回答超时。你可以重试。',
      unavailable: '问答服务暂不可用，请稍后重试。',
      limited: '请求过于频繁，请稍等再试。',
      occupied: 'AI 助手正在处理另一条请求，请稍候。',
      denied: '当前页面无法使用问答服务。',
      invalid: '消息未被接受，请缩短或修改后重试。',
      unexpected: '收到的回答格式异常。请重试。'
    },
    en: {
      open: 'Start chatting', title: 'Homepage Q&A', close: 'Close chat',
      byline: 'Jiancheng Wang \u00b7 Homepage AI assistant',
      intro: 'Hi! Ask about Jiancheng Wang\u2019s research, publications or experience.',
      privacy: 'Reloading clears this chat. Please keep private information out.',
      question: 'Ask the homepage assistant', send: 'Send', retry: 'Retry', you: 'You', ai: 'AI assistant',
      log: 'Conversation', pending: 'Waiting for a reply',
      network: 'Could not connect to the chat service. Check your connection and retry.',
      offline: 'You are offline. Reconnect and retry.',
      timeout: 'The reply took too long. You can retry.',
      unavailable: 'The chat service is temporarily unavailable. Try again shortly.',
      limited: 'Too many requests. Please wait a moment and retry.',
      occupied: 'The assistant is handling another request. Please try again shortly.',
      denied: 'This page is unable to use the chat service.',
      invalid: 'The message was rejected. Try editing or shortening it.',
      unexpected: 'The reply was unreadable. Please retry.'
    }
  };
  const lang = () => document.documentElement.lang === 'en' ? 'en' : 'zh';

  function renderLabels() {
    const copy = labels[lang()];
    for (const node of dialog.querySelectorAll('[data-chat-label]')) {
      node.textContent = copy[node.dataset.chatLabel];
    }
    bubble.textContent = copy.open;
    avatarButton.setAttribute('aria-label', copy.open);
    send.setAttribute('aria-label', copy.send);
    close.setAttribute('aria-label', copy.close);
    input.setAttribute('aria-label', copy.question);
    transcript.setAttribute('aria-label', copy.log);
    input.placeholder = copy.question;
    status.textContent = statusKey ? copy[statusKey] : '';
  }

  function appendMessage(role, content) {
    const row = document.createElement('div');
    row.className = 'homepage-chat-message homepage-chat-message-' + role;
    const name = document.createElement('strong');
    name.dataset.chatLabel = role === 'user' ? 'you' : 'ai';
    name.textContent = labels[lang()][name.dataset.chatLabel];
    const text = document.createElement('p');
    if (role === 'assistant') {
      const homepageLinks = /(https:\/\/jiancheng25\.github\.io\/(?:#[a-z0-9-]+)?)(?=$|[\s).,;:!?，。；！？）])/gi;
      for (const [index, part] of content.split(homepageLinks).entries()) {
        if (index % 2 === 0) {
          for (const [position, fragment] of part.split(/\*\*([^\n*]+)\*\*/g).entries()) {
            if (position % 2 === 0) {
              text.append(fragment);
            } else {
              const emphasis = document.createElement('b');
              emphasis.textContent = fragment;
              text.append(emphasis);
            }
          }
          continue;
        }
        const source = new URL(part);
        if (source.hash && !document.getElementById(source.hash.slice(1))) source.hash = '';
        const link = document.createElement('a');
        link.href = source.href;
        link.textContent = source.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        text.append(link);
      }
    } else {
      text.textContent = content;
    }
    row.append(name, text);
    transcript.append(row);
    feed.scrollTop = feed.scrollHeight;
    return row;
  }

  function setStatus(key, canRetry = false) {
    statusKey = key;
    status.textContent = key ? labels[lang()][key] : '';
    retry.hidden = !canRetry;
    feedback.hidden = !key;
    feedback.dataset.state = canRetry ? 'error' : key;
    dots.hidden = key !== 'pending';
    if (key) feed.scrollTop = feed.scrollHeight;
  }

  for (const trigger of [avatarButton, bubble]) {
    trigger.addEventListener('click', () => {
      opener = trigger;
      dialog.showModal();
      (busy ? close : input).focus();
    });
  }
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => opener?.focus());
  retry.addEventListener('click', () => form.requestSubmit());
  function updateSendButton() {
    send.disabled = busy || !input.value.trim();
  }

  input.addEventListener('input', updateSendButton);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || busy) return;
    const userMessage = { role: 'user', content: question };
    const draftRow = appendMessage('user', question);
    input.value = '';
    const pending = [...messages, userMessage];
    const encode = () => JSON.stringify({ language: lang(), messages: pending });
    while (pending.length > 1 && new TextEncoder().encode(encode()).length > 16384) {
      pending.splice(0, 2);
    }
    busy = true;
    input.readOnly = true;
    send.disabled = true;
    setStatus('pending');
    let answered = false;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        body: encode(),
        signal: AbortSignal.timeout(40000)
      });
      const data = await response.json().catch(error => {
        if (error.name === 'SyntaxError') return null;
        throw error;
      });
      if (!response.ok) {
        const reason = {
          400: 'invalid', 403: 'denied', 413: 'invalid',
          429: data?.error === 'busy' ? 'occupied' : 'limited',
          504: 'timeout'
        }[response.status];
        setStatus(reason || 'unavailable', true);
        return;
      }
      const answer = data?.answer;
      if (typeof answer !== 'string' || !answer.trim()) {
        setStatus('unexpected', true);
        return;
      }
      appendMessage('assistant', answer);
      messages.push(userMessage, { role: 'assistant', content: answer });
      if (messages.length > 6) messages.splice(0, 2);
      answered = true;
      setStatus('');
    } catch (error) {
      const reason = error.name === 'TimeoutError' ? 'timeout' : navigator.onLine ? 'network' : 'offline';
      setStatus(reason, true);
    } finally {
      busy = false;
      input.readOnly = false;
      if (!answered) {
        draftRow.remove();
        input.value = question;
      }
      updateSendButton();
      if (dialog.open && (dialog.contains(document.activeElement) || document.activeElement === document.body)) {
        input.focus();
      }
    }
  });

  new MutationObserver(renderLabels).observe(document.documentElement, { attributeFilter: ['lang'] });
  renderLabels();
})();
