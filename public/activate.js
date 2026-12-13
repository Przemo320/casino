'use strict';
const form = document.querySelector('#form');
const feedback = document.querySelector('#status');

// Obsługa parowania zegarka
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  feedback.textContent = 'Łączenie…';
  feedback.classList.remove('error');
  try {
    const data = Object.fromEntries(new FormData(form));
    const response = await fetch('/api/device/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error || 'Błąd serwera');
    form.reset();
    configureMode();
    feedback.textContent = json.message;
  } catch (error) {
    feedback.textContent = error.message;
    feedback.classList.add('error');
  } finally {
    button.disabled = false;
  }
});

const codeInput = form.elements.code;
codeInput.addEventListener('input', () => {
  const clean = text => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0,8);
  const position = clean(codeInput.value.slice(0,codeInput.selectionStart)).length;
  codeInput.value = clean(codeInput.value).replace(/^(.{4})(.+)$/, '$1-$2');
  const caret = position + Number(position > 4);
  codeInput.setSelectionRange(caret, caret);
});
function configureMode() {
  const register = form.elements.mode.value === 'register';
  const details = form.querySelector('details');
  if (register) details.open = false;
  details.hidden = register;
  form.elements.newPassword.disabled = register;
  form.elements.newPassword.value = '';
  form.elements.password.minLength = register ? 10 : 1;
  form.elements.password.autocomplete = register ? 'new-password' : 'current-password';
  form.elements.nick.minLength = register ? 3 : 1;
  if (register) form.elements.nick.pattern = '[A-Za-z0-9_]{3,12}';
  else form.elements.nick.removeAttribute('pattern');
  document.querySelector('#newHint').hidden = !register;
}
form.querySelectorAll('[name=mode]').forEach(input => input.addEventListener('change',configureMode));
form.querySelector('details').addEventListener('toggle', e => {
  if (!e.target.open) form.elements.newPassword.value = '';
});
configureMode();
