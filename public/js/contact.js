// Contact page: copy-to-clipboard buttons and the message form.

import { t, qs, qsa, toast } from './util.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
    say('');
    const invalid = validate();
    if (invalid) {
      invalid.focus();
      return;
    }

    // FormSubmit (formsubmit.co) sends the message as an e-mail to the address in the form action.
    const payload = {
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      subject: fields.subject.value.trim(),
      message: fields.message.value.trim(),
      _replyto: fields.email.value.trim(),
      _subject: `${fields.subject.value.trim()} — ${fields.name.value.trim()}`,
      _template: 'table',
      _captcha: 'false',
      _honey: form.elements.namedItem('_honey')?.value ?? '',
    };

    submit.disabled = true;
    submit.classList.add('is-sending');
    try {
      const response = await fetch(form.action.replace('https://formsubmit.co/', 'https://formsubmit.co/ajax/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      // FormSubmit answers errors with HTTP 200 and the string "false"; a first submission before activation
      // returns an activation note (the message is held and delivered after the owner clicks the link).
      const activation = /activat/i.test(data?.message ?? '');
      const ok = response.ok && (data?.success === true || data?.success === 'true' || activation);

      if (ok) {
        form.reset();
        say(t('Thank you! Your message is on its way.', 'ممنون! پیامتان ارسال شد.'));
        toast(t('Message sent', 'پیام ارسال شد'));
      } else {
        say(t('Your message could not be sent. Please try again later.', 'پیام ارسال نشد. بعداً دوباره تلاش کنید.'), { error: true });
      }
    } catch {
      say(t('You seem to be offline. Please try again later.', 'اتصال اینترنت را بررسی و دوباره تلاش کنید.'), { error: true });
    } finally {
      submit.disabled = false;
      submit.classList.remove('is-sending');
    }
  });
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
