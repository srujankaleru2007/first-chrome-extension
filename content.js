(() => {
  if (window.__catImageReplacerLoaded) return;
  window.__catImageReplacerLoaded = true;

  const REPLACED_CLASS = 'cat-image-replaced';
  let replacementActive = false;
  let observer = null;
  let replacementCount = 0;
  const originalMap = new Map();

  function setBadgeCount(count) {
    chrome.runtime.sendMessage({ type: 'UPDATE_BADGE', count }, () => {
      void chrome.runtime.lastError;
    });
  }

  function getImageCandidates() {
    const candidates = [];
    const nodes = document.querySelectorAll('img, [style*="background-image"]');

    nodes.forEach((node) => {
      if (!(node instanceof Element)) return;
      if (node.tagName === 'IMG') {
        const src = node.getAttribute('src');
        const srcset = node.getAttribute('srcset');
        if (src || srcset) candidates.push(node);
        return;
      }

      if (node instanceof HTMLElement) {
        const style = node.getAttribute('style') || '';
        if (style.includes('background-image')) candidates.push(node);
      }
    });

    return candidates;
  }

  function isValidImageUrl(url) {
    return Boolean(url) && /^(https?:\/\/|data:image\/)/i.test(url);
  }

  function extractBackgroundUrl(element) {
    const inline = element.style.backgroundImage;
    if (inline && inline !== 'none') {
      const match = inline.match(/url\(["']?([^"')]+)["']?\)/i);
      if (match?.[1]) return match[1];
    }

    const computed = getComputedStyle(element).backgroundImage;
    if (computed && computed !== 'none') {
      const match = computed.match(/url\(["']?([^"')]+)["']?\)/i);
      if (match?.[1]) return match[1];
    }

    return '';
  }

  function getOriginalUrl(element) {
    if (element instanceof HTMLImageElement) {
      return element.currentSrc || element.src || element.getAttribute('src') || '';
    }

    if (element instanceof HTMLElement) {
      return element.dataset.catOriginalUrl || extractBackgroundUrl(element);
    }

    return '';
  }

  function storeOriginal(element) {
    const originalUrl = getOriginalUrl(element);
    if (!originalUrl || !isValidImageUrl(originalUrl)) return null;

    const key = Math.random().toString(36).slice(2);
    originalMap.set(key, { element, originalUrl });
    element.dataset.catOriginalKey = key;

    if (element instanceof HTMLElement && !(element instanceof HTMLImageElement)) {
      element.dataset.catOriginalUrl = originalUrl;
    }

    return key;
  }

  function restoreElement(element) {
    const key = element.dataset.catOriginalKey;
    if (!key) return;

    const entry = originalMap.get(key);
    if (!entry?.originalUrl) return;

    if (element instanceof HTMLImageElement) {
      element.src = entry.originalUrl;
      element.removeAttribute('srcset');
    } else if (element instanceof HTMLElement) {
      element.style.backgroundImage = `url("${entry.originalUrl}")`;
    }

    element.classList.remove(REPLACED_CLASS);
    delete element.dataset.catOriginalKey;
    delete element.dataset.catOriginalUrl;
    originalMap.delete(key);
  }

  async function fetchCatImages(count = 10) {
    const response = await chrome.runtime.sendMessage({ type: 'GET_CAT_IMAGES', count });
    if (!response?.ok) throw new Error(response?.message || 'Unable to fetch cat images.');
    return Array.isArray(response.urls) ? response.urls.filter((url) => isValidImageUrl(url)) : [];
  }

  function replaceSingleElement(element, catUrl) {
    if (!(element instanceof Element) || element.classList.contains(REPLACED_CLASS)) return false;

    const originalKey = storeOriginal(element);
    if (!originalKey || !catUrl || !isValidImageUrl(catUrl)) return false;

    if (element instanceof HTMLImageElement) {
      const width = element.getAttribute('width') || element.naturalWidth || element.width || '';
      const height = element.getAttribute('height') || element.naturalHeight || element.height || '';
      element.src = catUrl;
      element.srcset = '';
      element.alt = 'Random cat image';
      element.classList.add(REPLACED_CLASS);
      element.style.transition = 'opacity 280ms ease';
      element.style.opacity = '0';
      if (width) element.setAttribute('width', String(width));
      if (height) element.setAttribute('height', String(height));
      requestAnimationFrame(() => {
        element.style.opacity = '1';
      });
    } else if (element instanceof HTMLElement) {
      element.style.backgroundImage = `url("${catUrl}")`;
      element.classList.add(REPLACED_CLASS);
      element.style.transition = 'background-image 280ms ease';
    }

    return true;
  }

  async function replaceAllImages() {
    replacementActive = true;
    const elements = getImageCandidates();
    if (!elements.length) {
      return { ok: false, message: 'No images found on this page.' };
    }

    const catUrls = await fetchCatImages(Math.min(10, elements.length));
    if (!catUrls.length) {
      return { ok: false, message: 'Could not fetch cat images. Try again.' };
    }

    let replaced = 0;
    elements.forEach((element, index) => {
      if (replaceSingleElement(element, catUrls[index % catUrls.length])) {
        replaced += 1;
      }
    });

    replacementCount = replaced;
    setBadgeCount(replacementCount);

    if (replaced) {
      return { ok: true, message: `${replaced} image${replaced === 1 ? '' : 's'} replaced with cats.` };
    }
    return { ok: false, message: 'No eligible images were replaced.' };
  }

  function restoreAllImages() {
    document.querySelectorAll(`.${REPLACED_CLASS}`).forEach((element) => restoreElement(element));
    replacementCount = 0;
    setBadgeCount(0);
    replacementActive = false;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    return { ok: true, message: 'Original images restored.' };
  }

  function startObserving() {
    if (observer) return;
    observer = new MutationObserver((mutations) => {
      if (!replacementActive) return;
      const hasNewNodes = mutations.some((mutation) => mutation.addedNodes.length > 0);
      if (!hasNewNodes) return;
      window.setTimeout(() => {
        replaceAllImages().catch(() => {});
      }, 220);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  async function handleMessage(message) {
    switch (message?.type) {
      case 'REPLACE_IMAGES':
        replacementActive = true;
        startObserving();
        return replaceAllImages();
      case 'RESTORE_IMAGES':
        return restoreAllImages();
      case 'SET_AUTO_REPLACE':
        replacementActive = Boolean(message.enabled);
        if (replacementActive) {
          startObserving();
          return replaceAllImages();
        }
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        return { ok: true, message: 'Auto replace disabled.' };
      case 'TOGGLE_REPLACE':
        replacementActive = !replacementActive;
        if (replacementActive) {
          startObserving();
          return replaceAllImages();
        }
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        return { ok: true, message: 'Cat replacements paused.' };
      default:
        return { ok: false, message: 'Unknown request.' };
    }
  }

  function init() {
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (response) => {
      if (chrome.runtime.lastError || !response?.autoReplace) return;
      replacementActive = true;
      startObserving();
      replaceAllImages().catch(() => {});
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    handleMessage(message)
      .then(sendResponse)
      .catch((error) => {
        sendResponse({ ok: false, message: error.message || 'Unexpected error.' });
      });
    return true;
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
