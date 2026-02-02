document.addEventListener('DOMContentLoaded', () => {
  setupStorageOptions();
  setupButtons();
});

function setupStorageOptions() {
  const options = document.querySelectorAll('input[name="storage"]');
  const folderWrapper = document.getElementById('folderInputWrapper');
  const folderInput = document.getElementById('folderPath');

  // Set initial state from storage
  chrome.storage.sync.get({
    storageMode: 'saveAs',
    folderPath: 'screenshots/',
    style: 'standard',
    addMargin: true
  }, (items) => {
    // Storage Mode
    const storageRadio = document.querySelector(`input[name="storage"][value="${items.storageMode}"]`);
    if (storageRadio) storageRadio.checked = true;

    // Folder Path
    if (folderInput) folderInput.value = items.folderPath || 'screenshots/';

    // Show folder input if defaultFolder is selected
    if (items.storageMode === 'defaultFolder' && folderWrapper) {
      folderWrapper.classList.add('visible');
    }

    // Style
    const styleRadio = document.querySelector(`input[name="style"][value="${items.style}"]`);
    if (styleRadio) styleRadio.checked = true;
  });

  options.forEach(option => {
    option.addEventListener('change', () => {
      chrome.storage.sync.set({ storageMode: option.value });

      // Toggle folder input visibility
      if (folderWrapper) {
        if (option.value === 'defaultFolder') {
          folderWrapper.classList.add('visible');
        } else {
          folderWrapper.classList.remove('visible');
        }
      }
    });
  });

  // Style listeners
  const styleOptions = document.querySelectorAll('input[name="style"]');
  styleOptions.forEach(option => {
    option.addEventListener('change', () => {
      chrome.storage.sync.set({ style: option.value });
    });
  });

  // Save folder path on change
  if (folderInput) {
    folderInput.addEventListener('change', () => {
      let path = folderInput.value.trim();
      if (path && !path.endsWith('/')) path += '/';
      chrome.storage.sync.set({ folderPath: path });
    });
  }
}

function setupButtons() {
  const getStartedBtn = document.getElementById('getStartedBtn');
  if (getStartedBtn) {
    getStartedBtn.addEventListener('click', () => {
      // Save final folder path
      const folderInput = document.getElementById('folderPath');
      if (folderInput) {
        let path = folderInput.value.trim();
        if (path && !path.endsWith('/')) path += '/';
        chrome.storage.sync.set({ folderPath: path });
      }

      chrome.storage.sync.set({ onboardingComplete: true }, () => {
        chrome.tabs.getCurrent((tab) => {
          if (tab) {
            chrome.tabs.remove(tab.id);
          }
        });
      });
    });
  }
}
