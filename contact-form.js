/* "Write to us" form on contact.html. Same idea as quote-form.js (services.html), with three fields instead of six.
   It does NOT send anything to a server. When every field is valid it opens the visitor's own mail app with the
   message already written, addressed to admin@pearlfox.io. We receive nothing until the visitor presses Send there.
   If no mail app opens (common on work PCs that use web mail), the message is shown in a box to copy and paste.
   Nothing is stored, and no tracking call is made. */
(function () {
  'use strict';
  var TO = 'admin@pearlfox.io';
  var MAX_LINK = 1900; // mail links longer than this are cut off by some browsers and mail apps
  var form = document.getElementById('contactForm');
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var box = $('cfMessage'), counter = $('cfCount'), fallback = $('cfFallback'), preview = $('cfPreview'), result = $('cfResult');

  var RULES = [
    { id: 'cfName', min: 2, text: 'Please enter your name.' },
    { id: 'cfType', min: 1, text: 'Please choose what this is about.' },
    { id: 'cfMessage', min: 10, text: 'Please tell us a little more (at least 10 characters).' }
  ];

  // Removes control characters. One-line fields also collapse runs of spaces; the message keeps its line breaks.
  function clean(text, keepLines) {
    var controls = keepLines ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g; // the message keeps \n (u000A)
    var v = String(text).replace(/\r\n?/g, '\n').replace(controls, ' ');
    if (!keepLines) v = v.replace(/\s+/g, ' ');
    return v.trim();
  }
  function value(id) { return clean($(id).value, id === 'cfMessage'); }

  function validate() {
    var first = null;
    RULES.forEach(function (r) {
      var el = $(r.id), bad = value(r.id).length < r.min;
      el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      $(r.id + 'Err').textContent = bad ? r.text : '';
      if (bad && !first) first = el;
    });
    return first;
  }

  function buildMessage() {
    return ['Hello PearlFox,', '', 'About: ' + $('cfType').selectedOptions[0].text, 'Name: ' + value('cfName'), '',
      'Message:', value('cfMessage'), '', '(Written with the form on pearlfox.io/contact.html)'].join('\n');
  }

  function show(text) { result.textContent = text; fallback.hidden = false; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    result.textContent = '';
    fallback.hidden = true;
    var firstBad = validate();
    if (firstBad) { firstBad.focus(); return; }

    var body = buildMessage();
    preview.value = body;
    var subject = 'Website message: ' + $('cfType').selectedOptions[0].text;
    var link = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.replace(/\n/g, '\r\n'));

    if (link.length > MAX_LINK) {
      show('Your message is too long for an email link, so we did not open your mail app. Please copy it below and email it to ' + TO + '.');
      return;
    }
    window.location.href = link;
    show('Your mail app should be opening with the message ready: check it and press Send. If nothing opened, copy the message below and email it to ' + TO + '.');
  });

  $('cfCopy').addEventListener('click', function () {
    var done = function () { $('cfCopied').textContent = 'Copied.'; };
    var select = function () { preview.focus(); preview.select(); $('cfCopied').textContent = 'Press Ctrl+C (Cmd+C on Mac) to copy.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(preview.value).then(done, select);
    else select();
  });

  box.addEventListener('input', function () { counter.textContent = box.value.length + ' / ' + box.maxLength; });
  // Clear a field's error as soon as it becomes valid.
  RULES.forEach(function (r) {
    $(r.id).addEventListener('input', function () {
      if (value(r.id).length >= r.min) { $(r.id).setAttribute('aria-invalid', 'false'); $(r.id + 'Err').textContent = ''; }
    });
  });
})();
