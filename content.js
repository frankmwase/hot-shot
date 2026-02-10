let isRecording = false;
let debounceTimer = null;

// Initial check for recording state
chrome.storage.local.get(['isRecording'], (result) => {
    isRecording = result.isRecording;
});

// Watch for changes in recording state
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.isRecording) {
        isRecording = changes.isRecording.newValue;
    }
});

function triggerCapture(eventType, details = {}) {
    if (!isRecording) return;

    if (debounceTimer) clearTimeout(debounceTimer);

    debounceTimer = setTimeout(() => {
        chrome.runtime.sendMessage({
            type: 'CAPTURE_SCREENSHOT',
            eventType,
            details: {
                url: window.location.href,
                timestamp: Date.now(),
                ...details
            }
        });
    }, 500); // 500ms debounce
}

// Interaction listeners
document.addEventListener('click', (e) => {
    triggerCapture('click', {
        x: e.clientX,
        y: e.clientY,
        target: e.target.tagName
    });
}, true);

document.addEventListener('submit', (e) => {
    triggerCapture('submit', {
        target: e.target.tagName
    });
}, true);

// Debounced scroll listener
let scrollTimeout;
window.addEventListener('scroll', () => {
    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
        triggerCapture('scroll');
    }, 1000); // Wait for scroll to settle
}, true);

// Listen for navigation/URL changes (for SPAs)
let lastUrl = location.href;
new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
        lastUrl = url;
        triggerCapture('navigation');
    }
}).observe(document, { subtree: true, childList: true });
