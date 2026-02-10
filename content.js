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
// Listen for flash messages
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'FLASH_SCREEN') {
        const flash = document.createElement('div');
        flash.style.position = 'fixed';
        flash.style.top = '0';
        flash.style.left = '0';
        flash.style.width = '100vw';
        flash.style.height = '100vh';
        flash.style.backgroundColor = 'white';
        flash.style.zIndex = '999999';
        flash.style.pointerEvents = 'none';
        flash.style.opacity = '0.8';
        flash.style.transition = 'opacity 0.2s ease-out';

        document.body.appendChild(flash);

        requestAnimationFrame(() => {
            flash.style.opacity = '0';
            setTimeout(() => {
                flash.remove();
            }, 200);
        });
    }
});
