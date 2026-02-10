// Background Service Worker
importScripts('lib/db.js');

let isRecording = false;
let sessionCount = 0;

// Initialize state
chrome.storage.local.get(['isRecording', 'count'], (result) => {
    isRecording = result.isRecording || false;
    sessionCount = result.count || 0;
});

// Handle messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'TOGGLE_RECORDING') {
        isRecording = message.isRecording;
        if (isRecording) {
            sessionCount = 0;
            chrome.storage.local.set({ count: 0 });
        }
    } else if (message.type === 'CAPTURE_SCREENSHOT' && isRecording) {
        handleCapture(sender.tab.id, message);
    }
});

// WebNavigation listener for page loads
chrome.webNavigation.onCompleted.addListener((details) => {
    if (isRecording && details.frameId === 0) {
        handleCapture(details.tabId, {
            type: 'CAPTURE_SCREENSHOT',
            eventType: 'navigation',
            details: {
                url: details.url,
                timestamp: Date.now()
            }
        });
    }
});

async function handleCapture(tabId, message) {
    try {
        const details = message.details || { timestamp: Date.now() };

        // Flash effect
        if (tabId && tabId !== -1) {
            chrome.tabs.sendMessage(tabId, { type: 'FLASH_SCREEN' }).catch(() => { });
        }

        const screenshotData = await chrome.tabs.captureVisibleTab(null, { format: 'png' });

        // Flash after capture to confirm
        if (tabId && tabId !== -1) {
            chrome.tabs.sendMessage(tabId, { type: 'FLASH_SCREEN' }).catch(() => { });
        }

        await storeScreenshot(screenshotData, message.eventType, details);

        sessionCount++;
        chrome.storage.local.set({ count: sessionCount });
        chrome.runtime.sendMessage({ type: 'COUNT_UPDATED', count: sessionCount });
    } catch (e) {
        console.error('Capture failed:', e);
    }
}

// Export Handling
chrome.runtime.onMessage.addListener(async (message) => {
    if (message.type === 'EXPORT_ZIP' || message.type === 'EXPORT_VIDEO' || message.type === 'EXPORT_PDF') {
        const type = message.type === 'EXPORT_ZIP' ? 'PROCESS_EXPORT_ZIP' :
            message.type === 'EXPORT_VIDEO' ? 'PROCESS_EXPORT_VIDEO' : 'PROCESS_EXPORT_PDF';
        await setupOffscreen();
        // Wait a bit or use a retry to ensure offscreen is ready
        sendMessageToOffscreenWithRetry({ type }, 5);
    }
});

async function sendMessageToOffscreenWithRetry(message, retries) {
    try {
        await chrome.runtime.sendMessage(message);
    } catch (e) {
        if (retries > 0) {
            console.log(`Offscreen not ready, retrying... (${retries} left)`);
            setTimeout(() => sendMessageToOffscreenWithRetry(message, retries - 1), 500);
        } else {
            console.error('Failed to send message to offscreen after retries:', e);
        }
    }
}

async function setupOffscreen() {
    const existingContexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT']
    });

    if (existingContexts.length > 0) return;

    await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['DISPLAY_MEDIA', 'BLOBS'],
        justification: 'Exporting screenshots to ZIP and Video using Canvas/JSZip'
    });
}

// Download handling (from offscreen)
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'DOWNLOAD_ZIP') {
        chrome.downloads.download({
            url: message.dataUrl,
            filename: 'screenshots.zip',
            saveAs: true
        });
    } else if (message.type === 'DOWNLOAD_VIDEO') {
        chrome.downloads.download({
            url: message.dataUrl,
            filename: 'recording.webm',
            saveAs: true
        });
    } else if (message.type === 'DOWNLOAD_PDF') {
        chrome.downloads.download({
            url: message.dataUrl,
            filename: 'session_report.pdf',
            saveAs: true
        });
    }
});

async function storeScreenshot(data, eventType, details) {
    const db = await initDB();
    await db.add('screenshots', {
        data,
        eventType,
        details,
        timestamp: Date.now()
    });
}
