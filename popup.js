const statusText = document.getElementById('statusText');
const replaceBtn = document.getElementById('replaceBtn');
const restoreBtn = document.getElementById('restoreBtn');
const autoToggle = document.getElementById('autoToggle');

function isSupportedUrl(url) {
  if (!url) return false;
  return /^https?:\/\//.test(url) || /^file:\/\//.test(url);
}

function setStatus(message, isWarning = false) {
  statusText.textContent = message;
  statusText.style.color = isWarning ? '#c2410c' : '#1f2937';
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function sendToActiveTab(message) {
  return new Promise((resolve) => {
    getActiveTab().then((tab) => {
      if (!tab?.id) {
        resolve({ ok: false, message: 'No active tab is available.' });
        return;
      }

      if (!isSupportedUrl(tab.url)) {
        resolve({ ok: false, message: 'This page cannot be modified (e.g. chrome:// pages).' });
        return;
      }

      chrome.tabs.sendMessage(tab.id, message, (response) => {
        if (chrome.runtime.lastError) {
          chrome.scripting.executeScript(
            { target: { tabId: tab.id }, files: ['content.js'] },
            () => {
              if (chrome.runtime.lastError) {
                resolve({ ok: false, message: 'Unable to access this page.' });
                return;
              }
              setTimeout(() => {
                chrome.tabs.sendMessage(tab.id, message, (reply) => {
                  if (chrome.runtime.lastError) {
                    resolve({ ok: false, message: 'Unable to reach this page. Try refreshing.' });
                    return;
                  }
                  resolve(reply || { ok: false, message: 'No response from page.' });
                });
              }, 150);
            }
          );
          return;
        }
        resolve(response || { ok: false, message: 'No response from page.' });
      });
    });
  });
}

function saveSettings() {
  chrome.storage.local.set({ autoReplace: autoToggle.checked });
}

async function init() {
  const data = await chrome.storage.local.get(['autoReplace']);
  autoToggle.checked = Boolean(data.autoReplace);

  replaceBtn.addEventListener('click', async () => {
    setStatus('Replacing images…');
    const response = await sendToActiveTab({ type: 'REPLACE_IMAGES' });
    setStatus(
      response?.ok ? response.message || 'Images replaced.' : response?.message || 'Unable to replace images.',
      !response?.ok
    );
  });

  restoreBtn.addEventListener('click', async () => {
    setStatus('Restoring originals…');
    const response = await sendToActiveTab({ type: 'RESTORE_IMAGES' });
    setStatus(
      response?.ok ? response.message || 'Images restored.' : response?.message || 'Unable to restore images.',
      !response?.ok
    );
  });

  autoToggle.addEventListener('change', async () => {
    saveSettings();
    const response = await sendToActiveTab({ type: 'SET_AUTO_REPLACE', enabled: autoToggle.checked });
    if (response?.ok && response.message) {
      setStatus(response.message);
    } else {
      setStatus(autoToggle.checked ? 'Auto replace enabled.' : 'Auto replace disabled.');
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
