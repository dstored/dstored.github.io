// Sends the website's forms to HubSpot through our own /api/form (see
// functions/api/form.js), after an invisible hCaptcha check. The visitor stays
// on the page: the form is replaced by a thank-you message, or shows an error
// they can retry. Each form names itself:
//   <form data-hubspot-form="book-a-demo">
// The Contact form uses data-hubspot-form="contact" and picks contact-sales,
// contact-support or contact-press from its topic.
//
// On success it fires a 'stored:lead' event on the form, which consent.js turns
// into the generate_lead event for Tag Manager.
(function () {
  // hCaptcha's site key is public (it goes in the page); Dave provided both.
  // On this computer (localhost) it uses hCaptcha's test key, which always
  // passes; everywhere else it uses the real Stored key. The matching secret
  // lives only in Cloudflare (HCAPTCHA_SECRET), never in this repo.
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var HCAPTCHA_SITEKEY = LOCAL
    ? '10000000-ffff-ffff-ffff-000000000001'
    : '60927eba-2aca-4e18-87f2-459e60d8864a';

  // Shown in the error message, so nobody is stuck if sending fails.
  var INBOX = {
    'book-a-demo': 'sales@joinstored.com',
    'sign-up': 'sales@joinstored.com',
    'contact-sales': 'sales@joinstored.com',
    'contact-support': 'support@joinstored.com',
    'contact-press': 'hello@joinstored.com',
    'partner': 'hello@joinstored.com'
  };

  var forms = document.querySelectorAll('form[data-hubspot-form]');
  if (!forms.length) return;

  var captcha = null;
  function loadCaptcha() {
    if (!HCAPTCHA_SITEKEY) return Promise.reject(new Error('hCaptcha site key not set'));
    if (captcha) return captcha;
    captcha = new Promise(function (resolve, reject) {
      window.storedCaptchaReady = function () { resolve(window.hcaptcha); };
      var s = document.createElement('script');
      s.src = 'https://js.hcaptcha.com/1/api.js?render=explicit&onload=storedCaptchaReady';
      s.async = true;
      s.onerror = function () { captcha = null; reject(new Error('hCaptcha did not load')); };
      document.head.appendChild(s);
    });
    return captcha;
  }

  function captchaToken(form) {
    return loadCaptcha().then(function (hcaptcha) {
      if (form._captchaId === undefined) {
        var box = document.createElement('div');
        form.appendChild(box);
        form._captchaId = hcaptcha.render(box, { sitekey: HCAPTCHA_SITEKEY, size: 'invisible' });
      } else {
        hcaptcha.reset(form._captchaId);
      }
      return hcaptcha.execute(form._captchaId, { async: true });
    }).then(function (result) { return result.response; });
  }

  function cookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  function formName(form) {
    var name = form.getAttribute('data-hubspot-form');
    return name === 'contact' ? 'contact-' + form.topic.value : name;
  }

  function values(form) {
    var out = {};
    form.querySelectorAll('input[name], select[name], textarea[name]').forEach(function (field) {
      out[field.name] = field.tagName === 'SELECT'
        ? (field.value ? field.options[field.selectedIndex].text : '')
        : field.value.trim();
    });
    return out;
  }

  function status(form, text, isError) {
    var el = form.querySelector('.form-status');
    if (!el) {
      el = document.createElement('p');
      el.className = 'form-status';
      el.setAttribute('role', isError ? 'alert' : 'status');
      form.querySelector('button[type="submit"]').insertAdjacentElement('afterend', el);
    }
    el.textContent = text;
    el.classList.toggle('form-status--error', !!isError);
  }

  forms.forEach(function (form) {
    // Loading hCaptcha when someone starts typing keeps it off pages nobody uses.
    form.addEventListener('focusin', function () { loadCaptcha().catch(function () {}); }, { once: true });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var button = form.querySelector('button[type="submit"]');
      if (button.disabled) return;
      button.disabled = true;
      status(form, 'Sending…');

      var name = formName(form);
      captchaToken(form).then(function (token) {
        return fetch('/api/form', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            form: name,
            fields: values(form),
            captcha: token,
            hutk: cookie('hubspotutk'),
            pageUri: location.href,
            pageName: document.title
          })
        });
      }).then(function (res) {
        if (!res.ok) throw new Error('Send failed: ' + res.status);
        form.dispatchEvent(new CustomEvent('stored:lead', { bubbles: true, detail: { form: name } }));
        var thanks = document.createElement('div');
        thanks.className = 'form-thanks';
        thanks.setAttribute('role', 'status');
        thanks.setAttribute('tabindex', '-1');
        thanks.innerHTML = '<p class="form-thanks__title">Thanks, it&rsquo;s on its way.</p>' +
          '<p class="form-thanks__text">' + (form.getAttribute('data-thanks') || 'We&rsquo;ll be in touch soon.') + '</p>';
        form.replaceWith(thanks);
        thanks.focus();
      }).catch(function () {
        button.disabled = false;
        status(form, 'Sorry, that didn’t send. Please try again, or email ' + (INBOX[name] || 'hello@joinstored.com') + '.', true);
      });
    });
  });
})();
