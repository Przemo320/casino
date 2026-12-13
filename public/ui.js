'use strict';
for (const button of document.querySelectorAll('.reveal')) {
  button.addEventListener('click', () => {
    const input = button.previousElementSibling;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(reveal));
    button.setAttribute('aria-label', reveal ? 'Ukryj hasło' : 'Pokaż hasło');
  });
}
