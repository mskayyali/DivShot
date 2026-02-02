let isInspecting = false;
let overlay = null;
let label = null;
let currentElement = null;

// Multi-select state
let selectedElements = []; // Array of {element, rect}
let isShiftHeld = false;
let guidanceOverlay = null;

// Track shift key state
document.addEventListener('keydown', (e) => {
  if (e.key === 'Shift') isShiftHeld = true;
}, true);

document.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') isShiftHeld = false;
}, true);

// Create overlay and label elements
function createOverlay() {
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'div-inspector-overlay';
    document.body.appendChild(overlay);
  }

  if (!label) {
    label = document.createElement('div');
    label.className = 'div-inspector-label';
    document.body.appendChild(label);
  }

  if (!guidanceOverlay) {
    guidanceOverlay = document.createElement('div');
    guidanceOverlay.className = 'div-inspector-guidance';
    document.body.appendChild(guidanceOverlay);
    updateGuidance();
  }
}

// Remove overlay and label
function removeOverlay() {
  if (overlay) {
    overlay.remove();
    overlay = null;
  }
  if (label) {
    label.remove();
    label = null;
  }
  if (guidanceOverlay) {
    guidanceOverlay.remove();
    guidanceOverlay = null;
  }
}

// Update overlay position and size
function updateOverlay(element) {
  if (!overlay || !label) return;

  const rect = element.getBoundingClientRect();

  overlay.style.left = rect.left + 'px';
  overlay.style.top = rect.top + 'px';
  overlay.style.width = rect.width + 'px';
  overlay.style.height = rect.height + 'px';
  overlay.style.display = 'block';

  const tagName = element.tagName.toLowerCase();
  const id = element.id ? `#${element.id}` : '';
  const className = element.className && typeof element.className === 'string'
    ? `.${element.className.split(' ')[0]}`
    : '';
  const elementLabel = `${tagName}${id}${className}`;

  label.textContent = elementLabel;
  label.style.left = rect.left + 'px';
  label.style.top = (rect.top - 25) + 'px';
  label.style.display = 'block';
}

// Update guidance text
function updateGuidance() {
  if (!guidanceOverlay) return;

  if (selectedElements.length === 0) {
    guidanceOverlay.innerHTML = `
      <div class="guidance-icon">🎯</div>
      <div class="guidance-text">Ready to capture</div>
      <div class="guidance-shortcuts">
        <span><kbd>Click</kbd> Capture</span>
        <span><kbd>Shift</kbd>+<kbd>Click</kbd> Multi-select</span>
        <span><kbd>Esc</kbd> Cancel</span>
      </div>
    `;
    return;
  }

  const mode = detectCompositionMode();
  guidanceOverlay.innerHTML = `
    <div class="guidance-icon">✨</div>
    <div class="guidance-text">${selectedElements.length} elements</div>
    <div class="guidance-mode-badge">${mode}</div>
    <div class="guidance-shortcuts">
      <span><kbd>Enter</kbd> Confirm</span>
      <span><kbd>Shift</kbd>+<kbd>Click</kbd> Add more</span>
      <span><kbd>Esc</kbd> Cancel</span>
    </div>
  `;
}

// Add element to selection
function addToSelection(element) {
  // Don't add if already selected
  if (selectedElements.some(s => s.element === element)) return;

  const rect = element.getBoundingClientRect();
  selectedElements.push({
    element,
    rect: {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height
    }
  });

  element.classList.add('div-inspector-selected');
  updateGuidance();
}

// Remove element from selection
function removeFromSelection(element) {
  const index = selectedElements.findIndex(s => s.element === element);
  if (index > -1) {
    selectedElements.splice(index, 1);
    element.classList.remove('div-inspector-selected');
    updateGuidance();
  }
}

// Toggle element in selection
function toggleSelection(element) {
  if (selectedElements.some(s => s.element === element)) {
    removeFromSelection(element);
  } else {
    addToSelection(element);
  }
}

// Clear all selections
function clearSelection() {
  selectedElements.forEach(s => {
    s.element.classList.remove('div-inspector-selected');
  });
  selectedElements = [];
  updateGuidance();
}

// Detect composition mode based on element alignment
function detectCompositionMode() {
  if (selectedElements.length <= 1) return 'single';

  const tolerance = 50; // pixels
  const widthTolerance = 0.2; // 20%

  // Get all rects
  const rects = selectedElements.map(s => s.rect);

  // Find average X position and width
  const avgX = rects.reduce((sum, r) => sum + r.x, 0) / rects.length;
  const avgWidth = rects.reduce((sum, r) => sum + r.width, 0) / rects.length;

  // Count how many elements are aligned (similar X and width)
  let alignedCount = 0;
  rects.forEach(r => {
    const xAligned = Math.abs(r.x - avgX) < tolerance;
    const widthAligned = Math.abs(r.width - avgWidth) / avgWidth < widthTolerance;
    if (xAligned && widthAligned) alignedCount++;
  });

  // If >70% are aligned, use stacked mode
  return (alignedCount / rects.length) > 0.7 ? 'stacked' : 'masked';
}

// Handle mouse move
function handleMouseMove(e) {
  if (!isInspecting) return;
  if (e.target === overlay || e.target === label || e.target === guidanceOverlay) return;
  if (e.target.classList.contains('div-inspector-selected')) return;

  currentElement = e.target;
  updateOverlay(currentElement);
}

// Handle click to capture or select
function handleClick(e) {
  if (!isInspecting) return;

  e.preventDefault();
  e.stopPropagation();

  if (!currentElement) return;

  if (isShiftHeld) {
    // Multi-select mode: toggle selection
    toggleSelection(currentElement);
  } else {
    // Capture mode
    if (selectedElements.length === 0) {
      // Single element capture (current behavior)
      captureSingleElement();
    } else {
      // Add current element if not already selected
      if (!selectedElements.some(s => s.element === currentElement)) {
        addToSelection(currentElement);
      }
      // Capture multi-selection
      captureMultiSelection();
    }
  }
}

// Capture single element (original behavior)
function captureSingleElement() {
  const rect = currentElement.getBoundingClientRect();
  chrome.storage.sync.get(['addMargin'], (settings) => {
    const padding = settings.addMargin ? 20 : 0;
    const elementInfo = {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
      padding: padding,
      devicePixelRatio: window.devicePixelRatio || 1,
      tagName: currentElement.tagName.toLowerCase(),
      radii: getBorderRadii(currentElement)
    };

    removeOverlay();
    document.body.classList.remove('div-inspector-active');
    document.removeEventListener('mousemove', handleMouseMove, true);
    document.removeEventListener('click', handleClick, true);
    document.removeEventListener('keydown', handleKeyDown, true);
    isInspecting = false;
    currentElement = null;

    setTimeout(() => {
      captureAndCrop(elementInfo);
    }, 100);
  });
}

// Capture multi-selection
function captureMultiSelection() {
  // Refresh rects (in case of scroll)
  const selections = selectedElements.map(s => ({
    rect: s.element.getBoundingClientRect(),
    element: s.element
  })).map(s => ({
    x: s.rect.left,
    y: s.rect.top,
    width: s.rect.width,
    height: s.rect.height,
    radii: getBorderRadii(s.element)
  }));

  const mode = detectCompositionMode();
  const dpr = window.devicePixelRatio || 1;

  // Clear visual state
  clearSelection();
  removeOverlay();
  document.body.classList.remove('div-inspector-active');
  document.removeEventListener('mousemove', handleMouseMove, true);
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('keydown', handleKeyDown, true);
  isInspecting = false;
  currentElement = null;

  chrome.storage.sync.get(['style', 'addMargin', 'isoDirection', 'isoShadow'], (settings) => {
    const style = settings.style || 'standard';
    const padding = settings.addMargin ? 20 : 0;
    const isoDirection = settings.isoDirection || 'top-right';
    const isoShadow = settings.isoShadow !== false;
    setTimeout(() => {
      captureMultiAndCompose(selections, mode, dpr, style, padding, isoDirection, isoShadow);
    }, 100);
  });
}

// Capture and compose multi-selection
function captureMultiAndCompose(selections, mode, dpr, style, padding, isoDirection, isoShadow) {
  chrome.runtime.sendMessage({
    action: 'captureForCrop',
    elementInfo: { devicePixelRatio: dpr }
  }, (response) => {
    if (!response || !response.success) {
      console.error('Capture failed:', response?.error);
      return;
    }

    if (mode === 'stacked') {
      composeStackedImage(response.image, selections, dpr, response.format, style, padding, isoDirection, isoShadow);
    } else {
      composeMaskedImage(response.image, selections, dpr, response.format, style, padding, isoDirection, isoShadow);
    }
  });
}

// Compose stacked image (elements stacked vertically)
function composeStackedImage(imageDataUrl, selections, dpr, format, style, padding, isoDirection, isoShadow) {
  // Sort by Y position
  selections.sort((a, b) => a.y - b.y);

  // Calculate total dimensions
  const maxWidth = Math.max(...selections.map(s => s.width));
  const totalHeight = selections.reduce((sum, s) => sum + s.height, 0);

  const img = new Image();
  img.onload = () => {
    const template = document.createElement('template');
    const canvas = document.createElement('canvas');
    document.body.appendChild(template);
    template.appendChild(canvas);

    const canvasWidth = (maxWidth + (padding * 2)) * dpr;
    const canvasHeight = (totalHeight + (padding * 2)) * dpr;

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let yOffset = padding;
    selections.forEach((sel) => {
      ctx.save();
      const xOffset = padding + (maxWidth - sel.width) / 2;

      if (sel.radii && sel.radii.some(r => r > 0)) {
        const r = sel.radii.map(v => v * dpr);
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(xOffset * dpr, yOffset * dpr, sel.width * dpr, sel.height * dpr, r);
        } else {
          ctx.rect(xOffset * dpr, yOffset * dpr, sel.width * dpr, sel.height * dpr);
        }
        ctx.clip();
      }

      ctx.drawImage(img,
        sel.x * dpr, sel.y * dpr,
        sel.width * dpr, sel.height * dpr,
        xOffset * dpr, yOffset * dpr,
        sel.width * dpr, sel.height * dpr
      );
      ctx.restore();
      yOffset += sel.height;
    });

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    let result;
    if (style === 'isometric') {
      result = applyIsometricTransform(canvas, format, isoDirection, isoShadow);
    } else {
      result = canvas.toDataURL(mimeType);
    }
    template.remove();

    showFlash(selections[0]);

    chrome.runtime.sendMessage({
      action: 'downloadImage',
      dataUrl: result,
      elementInfo: { tagName: 'multi-stacked' }
    });
  };
  img.src = imageDataUrl;
}

// Compose masked image (full viewport, only selected visible, then cropped to bounding box)
function composeMaskedImage(imageDataUrl, selections, dpr, format, style, padding, isoDirection, isoShadow) {
  // Find bounding box of all selections
  const minX = Math.min(...selections.map(s => s.x));
  const minY = Math.min(...selections.map(s => s.y));
  const maxX = Math.max(...selections.map(s => s.x + s.width));
  const maxY = Math.max(...selections.map(s => s.y + s.height));

  const totalWidth = maxX - minX;
  const totalHeight = maxY - minY;

  const img = new Image();
  img.onload = () => {
    const template = document.createElement('template');
    const canvas = document.createElement('canvas');
    document.body.appendChild(template);
    template.appendChild(canvas);

    const canvasWidth = (totalWidth + (padding * 2)) * dpr;
    const canvasHeight = (totalHeight + (padding * 2)) * dpr;

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw only selected areas from the screenshot, shifted into the new bounding box + padding
    selections.forEach((sel) => {
      ctx.save();
      const targetX = (sel.x - minX + padding) * dpr;
      const targetY = (sel.y - minY + padding) * dpr;

      if (sel.radii && sel.radii.some(r => r > 0)) {
        const r = sel.radii.map(v => v * dpr);
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(targetX, targetY, sel.width * dpr, sel.height * dpr, r);
        } else {
          ctx.rect(targetX, targetY, sel.width * dpr, sel.height * dpr);
        }
        ctx.clip();
      }

      ctx.drawImage(img,
        sel.x * dpr, sel.y * dpr,
        sel.width * dpr, sel.height * dpr,
        targetX, targetY,
        sel.width * dpr, sel.height * dpr
      );
      ctx.restore();
    });

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    let result;
    if (style === 'isometric') {
      result = applyIsometricTransform(canvas, format, isoDirection, isoShadow);
    } else {
      result = canvas.toDataURL(mimeType);
    }
    template.remove();

    showFlash(selections[0]);

    chrome.runtime.sendMessage({
      action: 'downloadImage',
      dataUrl: result,
      elementInfo: { tagName: 'multi-masked' }
    });
  };
  img.src = imageDataUrl;
}

// Capture and crop single element
function captureAndCrop(elementInfo) {
  chrome.storage.sync.get(['style', 'isoDirection', 'isoShadow'], (settings) => {
    const style = settings.style || 'standard';
    const isoDirection = settings.isoDirection || 'top-right';
    const isoShadow = settings.isoShadow !== false;

    chrome.runtime.sendMessage({
      action: 'captureForCrop',
      elementInfo: elementInfo
    }, (response) => {
      if (!response || !response.success) {
        console.error('Capture failed:', response?.error);
        return;
      }

      cropImage(response.image, elementInfo, response.format, style, isoDirection, isoShadow, (croppedDataUrl) => {
        showFlash(elementInfo);

        chrome.runtime.sendMessage({
          action: 'downloadImage',
          dataUrl: croppedDataUrl,
          elementInfo: elementInfo
        });
      });
    });
  });
}

// Crop image using canvas in DOM
function cropImage(imageDataUrl, area, format, style, isoDirection, isoShadow, done) {
  const dpr = area.devicePixelRatio;
  const padding = area.padding || 0;

  // Base dimensions
  const baseLeft = area.x * dpr;
  const baseTop = area.y * dpr;
  const baseWidth = area.width * dpr;
  const baseHeight = area.height * dpr;

  // Final dimensions (with padding)
  const finalWidth = baseWidth + (padding * 2 * dpr);
  const finalHeight = baseHeight + (padding * 2 * dpr);

  const template = document.createElement('template');
  const canvas = document.createElement('canvas');
  document.body.appendChild(template);
  template.appendChild(canvas);

  canvas.width = finalWidth;
  canvas.height = finalHeight;

  const img = new Image();
  img.onload = () => {
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Target position for the element within the padded canvas
    const targetX = padding * dpr;
    const targetY = padding * dpr;

    // Apply rounded corners clip if present
    if (area.radii && area.radii.some(r => r > 0)) {
      const r = area.radii.map(v => v * dpr);
      context.save();
      context.beginPath();
      if (context.roundRect) {
        context.roundRect(targetX, targetY, baseWidth, baseHeight, r);
      } else {
        context.rect(targetX, targetY, baseWidth, baseHeight);
      }
      context.clip();

      context.drawImage(img,
        baseLeft, baseTop,
        baseWidth, baseHeight,
        targetX, targetY,
        baseWidth, baseHeight
      );
      context.restore();
    } else {
      context.drawImage(img,
        baseLeft, baseTop,
        baseWidth, baseHeight,
        targetX, targetY,
        baseWidth, baseHeight
      );
    }

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';

    if (style === 'isometric') {
      const isoDataUrl = applyIsometricTransform(canvas, format, isoDirection, isoShadow);
      template.remove();
      done(isoDataUrl);
    } else {
      const cropped = canvas.toDataURL(mimeType);
      template.remove();
      done(cropped);
    }
  };
  img.src = imageDataUrl;
}

// Apply isometric transformation with options
function applyIsometricTransform(sourceCanvas, format, direction = 'top-right', addShadow = true) {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  // Direction → rotation angle mapping
  const directionAngles = {
    'top-right': 45,
    'top-left': -45,
    'bottom-right': 135,
    'bottom-left': -135
  };
  const angleDeg = directionAngles[direction] || 45;
  const rad = angleDeg * Math.PI / 180;

  // Calculate new bounding box to avoid clipping
  const isoW = (width * Math.abs(Math.cos(rad)) + height * Math.abs(Math.sin(rad)));
  const isoH = (width * Math.abs(Math.sin(rad)) + height * Math.abs(Math.cos(rad))) * 0.6;

  // Add extra space for shadow if enabled
  const shadowOffset = addShadow ? 30 : 0;
  const canvas = document.createElement('canvas');
  canvas.width = isoW + shadowOffset;
  canvas.height = isoH + shadowOffset;
  const ctx = canvas.getContext('2d');

  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;

  // Draw drop shadow first (behind the image)
  if (addShadow) {
    ctx.save();
    ctx.translate(centerX + 8, centerY + 12);
    ctx.scale(1, 0.6);
    ctx.rotate(rad);
    ctx.filter = 'blur(12px)';
    ctx.globalAlpha = 0.35;
    ctx.drawImage(sourceCanvas, -width / 2, -height / 2);
    ctx.restore();
  }

  // Draw the main transformed image
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(1, 0.6);
  ctx.rotate(rad);
  ctx.drawImage(sourceCanvas, -width / 2, -height / 2);
  ctx.restore();

  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  return canvas.toDataURL(mimeType);
}

// Show flash effect
function showFlash(elementInfo) {
  const flash = document.createElement('div');
  flash.style.cssText = `
    position: fixed;
    left: ${elementInfo.x}px;
    top: ${elementInfo.y}px;
    width: ${elementInfo.width}px;
    height: ${elementInfo.height}px;
    background: rgba(255, 255, 255, 0.8);
    pointer-events: none;
    z-index: 2147483647;
    animation: flash-fade 0.3s ease-out forwards;
  `;

  if (!document.getElementById('flash-keyframes')) {
    const style = document.createElement('style');
    style.id = 'flash-keyframes';
    style.textContent = `
      @keyframes flash-fade {
        0% { opacity: 1; }
        100% { opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 300);
}

// Handle escape key
function handleKeyDown(e) {
  if (e.key === 'Escape' && isInspecting) {
    e.preventDefault();
    if (selectedElements.length > 0) {
      clearSelection();
    } else {
      stopInspection();
    }
  }
}

// Start inspection mode
function startInspection() {
  if (isInspecting) return;

  isInspecting = true;
  createOverlay();
  document.body.classList.add('div-inspector-active');

  document.addEventListener('mousemove', handleMouseMove, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown, true);
}

// Stop inspection mode
function stopInspection() {
  isInspecting = false;
  clearSelection();
  removeOverlay();
  document.body.classList.remove('div-inspector-active');

  document.removeEventListener('mousemove', handleMouseMove, true);
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('keydown', handleKeyDown, true);

  currentElement = null;
}

// Listen for messages from background
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startInspection') {
    startInspection();
    sendResponse({ success: true });
  } else if (request.action === 'ping') {
    sendResponse({ success: true });
  } else if (request.action === 'copyToClipboard') {
    copyImageToClipboard(request.dataUrl)
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true; // Keep channel open for async
  }
  return true;
});

// Copy image data URL to clipboard
async function copyImageToClipboard(dataUrl) {
  const response = await fetch(dataUrl);
  const blob = await response.blob();

  // Clipboard API only supports PNG
  if (blob.type === 'image/png') {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob })
    ]);
  } else {
    // Convert to PNG if needed
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = dataUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': pngBlob })
    ]);
  }
}

// Get border radii for an element
function getBorderRadii(element) {
  const style = window.getComputedStyle(element);
  return [
    parseFloat(style.borderTopLeftRadius) || 0,
    parseFloat(style.borderTopRightRadius) || 0,
    parseFloat(style.borderBottomRightRadius) || 0,
    parseFloat(style.borderBottomLeftRadius) || 0
  ];
}
