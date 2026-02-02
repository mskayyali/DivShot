// Default settings
const defaultSettings = {
  onboardingComplete: false,
  storageMode: 'saveAs',
  folderPath: 'screenshots/',
  format: 'png',
  style: 'standard',
  isoDirection: 'top-right',
  isoShadow: true,
  jpegQuality: 95,
  filenamePattern: 'screenshot-{timestamp}',
  addMargin: true,
  showNotifications: true
};

// Load settings on page load
async function loadSettings() {
  const settings = await chrome.storage.sync.get(defaultSettings);

  // Storage mode
  selectStorageOption(settings.storageMode);
  document.getElementById('folderPath').value = settings.folderPath;

  // Screenshot quality
  document.getElementById('formatSelect').value = settings.format;
  document.getElementById('styleSelect').value = settings.style;
  document.getElementById('jpegQuality').value = settings.jpegQuality;
  document.getElementById('qualityValue').textContent = settings.jpegQuality;
  document.getElementById('filenamePattern').value = settings.filenamePattern;

  // Behavior
  document.getElementById('addMargin').checked = settings.addMargin;

  document.getElementById('showNotifications').checked = settings.showNotifications;

  // Show/hide JPEG quality based on format
  updateFormatSettings(settings.format);

  // Isometric options
  updateStyleSettings(settings.style);
  selectIsoDirection(settings.isoDirection);
  document.getElementById('isoShadow').checked = settings.isoShadow;
}

// Select storage option
function selectStorageOption(option) {
  document.querySelectorAll('.storage-option').forEach(opt => {
    opt.classList.remove('active');
  });

  document.getElementById('folderPathSetting').style.display = 'none';

  if (option === 'saveAs') {
    document.getElementById('saveAsOption').classList.add('active');
  } else if (option === 'defaultFolder') {
    document.getElementById('defaultFolderOption').classList.add('active');
    document.getElementById('folderPathSetting').style.display = 'block';
  } else if (option === 'clipboard') {
    document.getElementById('clipboardOption').classList.add('active');
  }
}

// Update format-related settings visibility
function updateFormatSettings(format) {
  const jpegQualitySetting = document.getElementById('jpegQualitySetting');
  if (format === 'jpeg') {
    jpegQualitySetting.style.display = 'block';
  } else {
    jpegQualitySetting.style.display = 'none';
  }
}

// Update style-related settings visibility
function updateStyleSettings(style) {
  const isometricOptions = document.getElementById('isometricOptions');
  if (style === 'isometric') {
    isometricOptions.style.display = 'block';
  } else {
    isometricOptions.style.display = 'none';
  }
}

// Select isometric direction
function selectIsoDirection(direction) {
  document.querySelectorAll('.iso-dir-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.dir === direction) {
      btn.classList.add('active');
    }
  });
}

// Get selected isometric direction
function getSelectedIsoDirection() {
  const activeBtn = document.querySelector('.iso-dir-btn.active');
  return activeBtn ? activeBtn.dataset.dir : 'top-right';
}

// Save settings
async function saveSettings() {
  const saveButton = document.getElementById('saveButton');
  const saveStatus = document.getElementById('saveStatus');

  // Disable button during save
  saveButton.disabled = true;
  saveStatus.textContent = 'Saving...';
  saveStatus.className = 'save-status';

  let selectedStorageMode = 'saveAs';
  if (document.getElementById('defaultFolderOption').classList.contains('active')) {
    selectedStorageMode = 'defaultFolder';
  } else if (document.getElementById('clipboardOption').classList.contains('active')) {
    selectedStorageMode = 'clipboard';
  }

  const settings = {
    onboardingComplete: true,
    storageMode: selectedStorageMode,
    folderPath: document.getElementById('folderPath').value || 'screenshots/',
    format: document.getElementById('formatSelect').value,
    style: document.getElementById('styleSelect').value,
    jpegQuality: parseInt(document.getElementById('jpegQuality').value),
    filenamePattern: document.getElementById('filenamePattern').value || 'screenshot-{timestamp}',
    isoDirection: getSelectedIsoDirection(),
    isoShadow: document.getElementById('isoShadow').checked,
    addMargin: document.getElementById('addMargin').checked,
    showNotifications: document.getElementById('showNotifications').checked
  };

  await chrome.storage.sync.set(settings);

  // Show success message
  saveStatus.textContent = 'Settings saved successfully';
  saveStatus.className = 'save-status success';
  saveButton.disabled = false;

  // Clear success message after 3 seconds
  setTimeout(() => {
    saveStatus.textContent = '';
  }, 3000);
}

// Reset settings
async function resetSettings() {
  if (!confirm('Are you sure you want to reset all settings to defaults? This cannot be undone.')) {
    return;
  }

  await chrome.storage.sync.clear();
  await chrome.storage.sync.set(defaultSettings);

  // Reload settings UI
  await loadSettings();

  const saveStatus = document.getElementById('saveStatus');
  saveStatus.textContent = 'Settings reset to defaults';
  saveStatus.className = 'save-status success';

  setTimeout(() => {
    saveStatus.textContent = '';
  }, 3000);
}

// Event listeners
document.getElementById('formatSelect').addEventListener('change', (e) => {
  updateFormatSettings(e.target.value);
});

document.getElementById('styleSelect').addEventListener('change', (e) => {
  updateStyleSettings(e.target.value);
});

document.getElementById('jpegQuality').addEventListener('input', (e) => {
  document.getElementById('qualityValue').textContent = e.target.value;
});

document.getElementById('saveAsOption').addEventListener('click', () => {
  selectStorageOption('saveAs');
});

document.getElementById('defaultFolderOption').addEventListener('click', () => {
  selectStorageOption('defaultFolder');
});

document.getElementById('clipboardOption').addEventListener('click', () => {
  selectStorageOption('clipboard');
});

document.getElementById('saveButton').addEventListener('click', saveSettings);

document.getElementById('resetButton').addEventListener('click', resetSettings);


// Initialize
// Wait for DOM to be ready
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();

  // Isometric direction button handlers
  document.querySelectorAll('.iso-dir-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectIsoDirection(btn.dataset.dir);
    });
  });
});
