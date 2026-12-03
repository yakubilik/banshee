import { VERSION } from '@banshee/core';

// Display version on the page
const versionEl = document.getElementById('version');
if (versionEl) {
  versionEl.textContent = `Version: ${VERSION}`;
  versionEl.style.marginTop = '1rem';
  versionEl.style.fontFamily = 'monospace';
  versionEl.style.color = '#666';
}

console.log(`Banshee site v${VERSION}`);