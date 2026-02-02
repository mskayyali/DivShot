// Handle extension icon click - start inspection directly
chrome.action.onClicked.addListener(async (tab) => {
  // Check onboarding first
  const { onboardingComplete } = await chrome.storage.sync.get(['onboardingComplete']);

  if (!onboardingComplete) {
    chrome.tabs.create({ url: 'onboarding.html' });
    return;
  }

  // Don't allow on chrome:// or extension pages
  if (!tab.url ||
    tab.url.startsWith('chrome://') ||
    tab.url.startsWith('chrome-extension://') ||
    tab.url.startsWith('about:')) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon128.png',
      title: 'Cannot Inspect',
      message: 'Cannot inspect browser pages. Please use on a regular webpage.',
      priority: 1
    });
    return;
  }

  // Check if script is already running
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'ping' });
    // Script exists, proceed to start inspection
  } catch (e) {
    // Ping failed, inject script
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ['content.css']
      });
    } catch (injectError) {
      // Inject failed (likely restricted page)
      return;
    }
  }

  // Small delay then start inspection
  setTimeout(() => {
    chrome.tabs.sendMessage(tab.id, { action: 'startInspection' });
  }, 100);
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'captureForCrop') {
    // Capture the visible tab and send back to content script for cropping
    handleCapture(request.elementInfo, sender.tab.id, sendResponse);
    return true; // Keep channel open for async response
  }
  else if (request.action === 'downloadImage') {
    // Download the cropped image from content script
    handleDownload(request.dataUrl, request.elementInfo, sender.tab?.id);
  }
});

async function handleCapture(elementInfo, tabId, sendResponse) {
  try {
    const settings = await chrome.storage.sync.get({
      format: 'png',
      jpegQuality: 100
    });

    // Capture as PNG for lossless quality
    const dataUrl = await chrome.tabs.captureVisibleTab(null, {
      format: 'png'
    });

    // Send image back to content script for cropping
    sendResponse({
      success: true,
      image: dataUrl,
      format: settings.format,
      quality: settings.jpegQuality
    });
  } catch (error) {
    console.error('Capture failed:', error);
    sendResponse({ success: false, error: error.message });
  }
}

async function handleDownload(dataUrl, elementInfo, tabId) {
  const settings = await chrome.storage.sync.get({
    storageMode: 'saveAs',
    folderPath: 'screenshots/',
    format: 'png',
    filenamePattern: 'screenshot-{timestamp}',
    showNotifications: true
  });

  // Handle clipboard mode
  if (settings.storageMode === 'clipboard') {
    await copyToClipboard(dataUrl, settings.showNotifications, tabId);
    return;
  }

  // Handle file download modes
  const filename = generateFilename(settings.filenamePattern, settings.format, elementInfo);

  let fullPath = filename;
  if (settings.storageMode === 'defaultFolder' && settings.folderPath) {
    fullPath = settings.folderPath.endsWith('/')
      ? settings.folderPath + filename
      : settings.folderPath + '/' + filename;
  }

  chrome.downloads.download({
    url: dataUrl,
    filename: fullPath,
    saveAs: settings.storageMode === 'saveAs'
  }, (downloadId) => {
    if (settings.showNotifications && downloadId) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icon128.png',
        title: 'Screenshot Saved',
        message: `Saved as ${filename}`,
        priority: 0
      });
    }
  });
}

// Copy image to clipboard via content script (which has document focus)
async function copyToClipboard(dataUrl, showNotification, tabId) {
  try {
    if (!tabId) {
      throw new Error('No tab ID available');
    }

    // Send copy request to content script
    const response = await chrome.tabs.sendMessage(tabId, {
      action: 'copyToClipboard',
      dataUrl: dataUrl
    });

    if (response && response.success) {
      if (showNotification) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icon128.png',
          title: 'Copied to Clipboard',
          message: 'Screenshot ready to paste',
          priority: 0
        });
      }
    } else {
      throw new Error(response?.error || 'Copy failed');
    }
  } catch (error) {
    console.error('Clipboard copy failed:', error);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon128.png',
      title: 'Copy Failed',
      message: error.message || 'Could not copy to clipboard',
      priority: 1
    });
  }
}

function generateFilename(pattern, format, elementInfo) {
  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const date = now.toISOString().split('T')[0];
  const time = now.toTimeString().split(' ')[0].replace(/:/g, '-');
  const element = elementInfo?.tagName || 'element';

  let filename = pattern
    .replace('{timestamp}', timestamp)
    .replace('{date}', date)
    .replace('{time}', time)
    .replace('{element}', element);

  if (!filename.endsWith(`.${format}`)) {
    filename += `.${format}`;
  }

  return filename;
}
