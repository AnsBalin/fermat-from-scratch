// The button that copies a line for an AI chat, in CopyForAI.astro and AIBox.astro. Runs in the browser.
const button = document.querySelector<HTMLButtonElement>('[data-copy-for-ai]');
const label = button?.querySelector('span');
if (button && label) {
  const words = label.textContent!;
  let timer = 0;
  button.addEventListener('click', async () => {
    const line = button.dataset.copyForAi!;
    try {
      await navigator.clipboard.writeText(line);
      label.textContent = 'Copied';
    } catch {
      return void prompt('Copy this line:', line);
    }
    clearTimeout(timer);
    timer = window.setTimeout(() => (label.textContent = words), 2500);
  });
}

export {};
