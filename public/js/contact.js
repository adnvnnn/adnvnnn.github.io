// Contact page: copy-to-clipboard buttons and the message form.

import { t, qs, qsa, el, toast } from './util.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let mailtoTimer = 0;
/** The mailto: hand-off waiting for an answer, or null. */
let pendingMail = null;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / insecure origins: fall back to a hidden textarea.
    const area = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.append(area);
    area.select();
    const ok = document.execCommand?.('copy') ?? false;
    area.remove();
    return ok;
  }
}

function initCopy() {
  for (const button of qsa('.copy[data-copy]')) {
    button.addEventListener('click', async () => {
      const ok = await copyText(button.dataset.copy);
      toast(ok ? t('Copied to clipboard', 'کپی شد') : t('Could not copy — select the text instead', 'کپی نشد. متن را دستی انتخاب کنید.'), { error: !ok });
      if (!ok) return;
      button.classList.add('is-copied');
      const icon = qs('use', button);
      icon?.setAttribute('href', '#i-check');
      setTimeout(() => {
        button.classList.remove('is-copied');
        icon?.setAttribute('href', '#i-copy');
      }, 1400);
    });
  }
}

function initForm() {
  const form = qs('[data-contact-form]');
  if (!form) return;

  const status = qs('.form__status', form);
  const submit = qs('button[type="submit"]', form);
  const fields = {
    name: form.elements.name,
    email: form.elements.email,
    subject: form.elements.subject,
    message: form.elements.message,
  };

  const rules = {
    name: (value) => (value.trim() ? '' : t('Please tell me your name.', 'اسمتان را بنویسید.')),
    email: (value) => (EMAIL.test(value.trim()) ? '' : t('Please enter a valid e-mail address.', 'ایمیل معتبری وارد کنید.')),
    subject: (value) => (value.trim() ? '' : t('Please add a short subject.', 'موضوع پیام را بنویسید.')),
    message: (value) => (value.trim().length >= 10 ? '' : t('Please write at least a few words.', 'کمی بیشتر بنویسید؛ حداقل ۱۰ حرف.')),
  };

  function setError(name, message) {
    const input = fields[name];
    const error = qs(`#cf-${name}-error`, form);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (message) input.setAttribute('aria-describedby', error.id);
    else input.removeAttribute('aria-describedby');
    error.textContent = message;
    error.hidden = !message;
  }

  function validate() {
    let firstInvalid = null;
    for (const name of Object.keys(fields)) {
      const message = rules[name](fields[name].value);
      setError(name, message);
      firstInvalid ??= message ? fields[name] : null;
    }
    return firstInvalid;
  }

  function say(message, { error = false } = {}) {
    pendingMail = null;
    status.textContent = message;
    status.classList.toggle('is-error', error);
    status.hidden = !message;
  }

  for (const name of Object.keys(fields)) {
    fields[name].addEventListener('input', () => {
      if (fields[name].getAttribute('aria-invalid') === 'true') setError(name, rules[name](fields[name].value));
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearTimeout(mailtoTimer);
    say('');
    const invalid = validate();
    if (invalid) {
      invalid.focus();
      return;
    }

    const payload = {
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      subject: fields.subject.value.trim(),
      message: fields.message.value.trim(),
      website: form.elements.website.value,
    };

    submit.disabled = true;
    submit.classList.add('is-sending');
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        form.reset();
        say(t('Thank you! Your message is on its way.', 'ممنون! پیامتان ارسال شد.'));
        toast(t('Message sent', 'پیام ارسال شد'));
      } else if (response.status === 400) {
        const { errors = {} } = await response.json().catch(() => ({}));
        for (const [name, message] of Object.entries(errors)) if (fields[name]) setError(name, message);
        say(t('Please check the highlighted fields.', 'موارد مشخص‌شده را بررسی کنید.'), { error: true });
      } else if (response.status === 429) {
        say(t('Too many attempts — please try again in a minute.', 'تعداد درخواست‌ها زیاد است. یک دقیقه دیگر دوباره تلاش کنید.'), { error: true });
      } else if ([404, 405, 501].includes(response.status)) {
        // No server to deliver the message (a static host answers 404 or 405, an app without a mail account 501):
        // hand it to the visitor's mail app instead.
        const address = qs('.info__value[href^="mailto:"]')?.textContent.trim() ?? '';
        const mailto = `mailto:${address}` +
          `?subject=${encodeURIComponent(payload.subject)}` +
          `&body=${encodeURIComponent(`${payload.message}\n\n— ${payload.name} (${payload.email})`)}`;
        say(t('Opening your mail app…', 'در حال باز کردن برنامه ایمیل…'));
        pendingMail = { status, address, mailto };
        location.href = mailto;
        // A desktop with no mail app set up ignores mailto: links and nothing happens, so the message above would
        // never change. If this page still has the focus a moment later, the app did not open: show the address.
        mailtoTimer = setTimeout(() => {
          if (document.hasFocus()) flushMailFallback();
        }, 1600);
      } else {
        say(t('Something went wrong. Please try again later.', 'خطایی رخ داد. بعداً دوباره تلاش کنید.'), { error: true });
      }
    } catch {
      say(t('You seem to be offline. Please try again later.', 'اتصال اینترنت را بررسی و دوباره تلاش کنید.'), { error: true });
    } finally {
      submit.disabled = false;
      submit.classList.remove('is-sending');
    }
  });

  // The mail app opened and the visitor came back to this tab: the "Opening your mail app…" note is stale now,
  // so replace it with the address hint. (A tab that stayed in front is handled by the timer above.)
  const settle = () => {
    if (pendingMail && document.visibilityState === 'visible') flushMailFallback();
  };
  document.addEventListener('visibilitychange', settle);
  window.addEventListener('focus', settle);
}

/** Replace the "Opening…" note with the address hint (a link that opens the mail app again, and a copy button). */
function flushMailFallback() {
  const mail = pendingMail;
  pendingMail = null;
  clearTimeout(mailtoTimer);
  if (mail) showMailFallback(mail.status, mail.address, mail.mailto);
}

/** The "did not open" note: the address as a link (trying the app again) and a copy button. */
function showMailFallback(status, address, mailto) {
  if (!address) return;
  const link = el('a', { class: 'form__fallback-link', href: mailto }, address);
  const copy = el('button', { class: 'copy form__fallback-copy', type: 'button', 'aria-label': t('Copy e-mail address', 'کپی ایمیل') });
  copy.innerHTML = '<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-copy"></use></svg>';
  copy.addEventListener('click', async () => {
    const ok = await copyText(address);
    toast(ok ? t('Copied to clipboard', 'کپی شد') : t('Could not copy — select the text instead', 'کپی نشد. متن را دستی انتخاب کنید.'), { error: !ok });
    if (!ok) return;
    copy.classList.add('is-copied');
    const icon = qs('use', copy);
    icon?.setAttribute('href', '#i-check');
    setTimeout(() => {
      copy.classList.remove('is-copied');
      icon?.setAttribute('href', '#i-copy');
    }, 1400);
  });
  status.classList.remove('is-error');
  status.replaceChildren(t('If your mail app did not open, email me at ', 'اگر برنامه ایمیل باز نشد، به این نشانی ایمیل بزنید: '), link, copy);
  status.hidden = false;
}

/** On a narrow card the address wraps (see .info__value); offer a break after the "@" so it never splits mid-word. */
function initWrapHints() {
  for (const link of qsa('a.info__value[href^="mailto:"]')) {
    const [local, domain] = link.textContent.trim().split('@');
    if (domain) link.replaceChildren(`${local}@`, document.createElement('wbr'), domain);
  }
}

export function initContact() {
  initCopy();
  initForm();
  initWrapHints();
}
