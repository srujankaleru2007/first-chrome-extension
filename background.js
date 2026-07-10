const DEFAULT_SETTINGS = { autoReplace: false, animations: true };
const CAT_API_URL = 'https://api.thecatapi.com/v1/images/search';
const CAT_API_KEY = 'live_mMLGafqX4pgizE9wRBCOv4ddjefrvQvRGaWpn9b4Vwgs01W1jhRvhMllOuFRqyJ7';

function isSupportedUrl(url) {
  if (!url) return false;
  return /^https?:\/\//.test(url) || /^file:\/\//.test(url);
}

function setBadge(count) {
  const text = count > 0 ? String(count) : '';
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color: '#ff7b54' });
}

function sendToTab(tabId, message, callback) {
  chrome.tabs.sendMessage(tabId, message, (response) => {
    if (chrome.runtime.lastError) {
      chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }, () => {
        if (chrome.runtime.lastError) {
          callback?.({ ok: false, message: 'This page cannot be modified.' });
          return;
        }
        setTimeout(() => {
          chrome.tabs.sendMessage(tabId, message, (reply) => {
            if (chrome.runtime.lastError) {
              callback?.({ ok: false, message: 'Unable to reach this page. Try refreshing.' });
              return;
            }
            callback?.(reply);
          });
        }, 150);
      });
      return;
    }
    callback?.(response);
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['autoReplace', 'animations'], (data) => {
    chrome.storage.local.set({
      autoReplace: typeof data.autoReplace === 'boolean' ? data.autoReplace : DEFAULT_SETTINGS.autoReplace,
      animations: typeof data.animations === 'boolean' ? data.animations : DEFAULT_SETTINGS.animations
    });
  });

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'replace-cat-images',
      title: 'Replace images with cats',
      contexts: ['page', 'selection', 'image']
    });
    chrome.contextMenus.create({
      id: 'restore-cat-images',
      title: 'Restore original images',
      contexts: ['page', 'selection', 'image']
    });
  });

  setBadge(0);
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id || !isSupportedUrl(tab.url)) return;

  if (info.menuItemId === 'replace-cat-images') {
    sendToTab(tab.id, { type: 'REPLACE_IMAGES' });
  } else if (info.menuItemId === 'restore-cat-images') {
    sendToTab(tab.id, { type: 'RESTORE_IMAGES' });
  }
});

async function fetchCatImageUrls(count = 1) {
  const response = await fetch(`${CAT_API_URL}?limit=${count}`, {
    headers: { 'x-api-key': CAT_API_KEY }
  });

  if (!response.ok) {
    throw new Error('Unable to fetch cat images.');
  }

  const data = await response.json();
  const urls = Array.isArray(data)
    ? data.map((item) => item?.url).filter((url) => typeof url === 'string' && /^https?:\/\//i.test(url))
    : [];

  if (!urls.length) {
    throw new Error('No cat image available.');
  }

  return urls;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'UPDATE_BADGE') {
    setBadge(message.count || 0);
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === 'SET_AUTO_REPLACE') {
    chrome.storage.local.set({ autoReplace: Boolean(message.enabled) });
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === 'GET_SETTINGS') {
    chrome.storage.local.get(['autoReplace', 'animations'], (data) => {
      sendResponse({
        ok: true,
        autoReplace: Boolean(data.autoReplace),
        animations: Boolean(data.animations)
      });
    });
    return true;
  }

  if (message?.type === 'GET_CAT_IMAGES') {
    fetchCatImageUrls(message.count || 1)
      .then((urls) => sendResponse({ ok: true, urls }))
      .catch((error) => sendResponse({ ok: false, message: error.message || 'Unable to fetch cat images.' }));
    return true;
  }

  return false;
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'toggle-cat-replace') return;

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab?.id || !isSupportedUrl(tab.url)) return;
    sendToTab(tab.id, { type: 'TOGGLE_REPLACE' });
  });
});
