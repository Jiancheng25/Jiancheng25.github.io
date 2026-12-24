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

  const labels = {
    zh: {
      open: '点我开始聊天', title: '主页问答', close: '关闭聊天',
      intro: '我是主页 AI 助手，可以根据公开资料回答有关王建成的问题。',
      privacy: '刷新页面会清空本次会话。请勿输入个人隐私资料。',
      question: '输入你的问题', send: '发送', retry: '重试', you: '你', ai: 'AI 助手',
      log: '当前对话', pending: '正在回答…', failure: '暂时无法回答，请重试。',
      limited: '当前请求较多，请稍后重试。'
    },
    en: {
      open: 'Start chatting', title: 'Homepage Q&A', close: 'Close chat',
      intro: 'I am the homepage AI assistant. Ask me about Jiancheng Wang\u2019s public profile.',
      privacy: 'Reloading clears this conversation. Please keep private information out of your messages.',
      question: 'Type your question', send: 'Send', retry: 'Retry', you: 'You', ai: 'AI assistant',
      log: 'Conversation', pending: 'Preparing an answer…', failure: 'Could not get an answer. Please try again.',
      limited: 'The service is busy. Please try again shortly.'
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
          text.append(part);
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
    transcript.scrollTop = transcript.scrollHeight;
  }

  function setStatus(key, canRetry = false) {
    statusKey = key;
    status.textContent = key ? labels[lang()][key] : '';
    retry.hidden = !canRetry;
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
    const pending = [...messages, userMessage];
    const encode = () => JSON.stringify({ language: lang(), messages: pending });
    while (pending.length > 1 && new TextEncoder().encode(encode()).length > 16384) {
      pending.splice(0, 2);
    }
    busy = true;
    input.readOnly = true;
    send.disabled = true;
    setStatus('pending');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        body: encode(),
        signal: AbortSignal.timeout(35000)
      });
      if (!response.ok) {
        setStatus(response.status === 429 ? 'limited' : 'failure', true);
        return;
      }
      const { answer } = await response.json();
      if (typeof answer !== 'string' || !answer.trim()) throw new Error();
      appendMessage('user', question);
      appendMessage('assistant', answer);
      messages.push(userMessage, { role: 'assistant', content: answer });
      if (messages.length > 6) messages.splice(0, 2);
      input.value = '';
      setStatus('');
    } catch {
      setStatus('failure', true);
    } finally {
      busy = false;
      input.readOnly = false;
      send.disabled = false;
      if (dialog.open && (dialog.contains(document.activeElement) || document.activeElement === document.body)) {
        input.focus();
      }
    }
  });

  new MutationObserver(renderLabels).observe(document.documentElement, { attributeFilter: ['lang'] });
  renderLabels();
})();
