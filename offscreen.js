// Offscreen document for clipboard operations
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'copyToClipboard') {
        copyImageToClipboard(request.dataUrl)
            .then(() => sendResponse({ success: true }))
            .catch((error) => sendResponse({ success: false, error: error.message }));
        return true; // Keep channel open for async response
    }
});

async function copyImageToClipboard(dataUrl) {
    // Convert data URL to blob
    const response = await fetch(dataUrl);
    const blob = await response.blob();

    // Determine the correct MIME type
    const mimeType = blob.type || 'image/png';

    // For PNG, we can write directly
    if (mimeType === 'image/png') {
        await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
        ]);
    } else {
        // For JPEG or other formats, convert to PNG first (clipboard only supports PNG)
        const pngBlob = await convertToPng(blob);
        await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': pngBlob })
        ]);
    }
}

async function convertToPng(blob) {
    const imageBitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(imageBitmap, 0, 0);
    return await canvas.convertToBlob({ type: 'image/png' });
}
