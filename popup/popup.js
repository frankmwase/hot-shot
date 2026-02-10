let isRecording = false;
let count = 0;
let startTime = null;
let timerInterval = null;

const toggleBtn = document.getElementById('toggleBtn');
const statusBadge = document.getElementById('status');
const countEl = document.getElementById('count');
const timerEl = document.getElementById('timer');
const zipBtn = document.getElementById('zipBtn');
const pdfBtn = document.getElementById('pdfBtn');
const videoBtn = document.getElementById('videoBtn');

// Initialize state from storage
chrome.storage.local.get(['isRecording', 'count', 'startTime'], (result) => {
    isRecording = result.isRecording || false;
    count = result.count || 0;
    startTime = result.startTime || null;
    updateUI();
});

function updateUI() {
    toggleBtn.textContent = isRecording ? 'Stop Recording' : 'Start Recording';
    toggleBtn.style.background = isRecording ? '#ef4444' : '#6366f1';
    statusBadge.textContent = isRecording ? 'RECORDING' : 'IDLE';
    statusBadge.className = `status-badge ${isRecording ? 'status-recording' : 'status-idle'}`;
    countEl.textContent = count;

    zipBtn.disabled = count === 0 || isRecording;
    pdfBtn.disabled = count === 0 || isRecording;
    videoBtn.disabled = count === 0 || isRecording;

    if (isRecording && startTime) {
        startTimer();
    } else {
        stopTimer();
    }
}

function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const now = Date.now();
        const diff = Math.floor((now - startTime) / 1000);
        const mins = Math.floor(diff / 60).toString().padStart(2, '0');
        const secs = (diff % 60).toString().padStart(2, '0');
        timerEl.textContent = `${mins}:${secs}`;
    }, 1000);
}

function stopTimer() {
    clearInterval(timerInterval);
    timerEl.textContent = '00:00';
}

toggleBtn.addEventListener('click', () => {
    isRecording = !isRecording;
    if (isRecording) {
        startTime = Date.now();
        count = 0;
    }

    chrome.storage.local.set({ isRecording, startTime, count }, () => {
        chrome.runtime.sendMessage({ type: 'TOGGLE_RECORDING', isRecording });
        updateUI();
    });
});

zipBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'EXPORT_ZIP' });
});

pdfBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'EXPORT_PDF' });
});

videoBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'EXPORT_VIDEO' });
});

// Update count in real-time if background sends message
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'COUNT_UPDATED') {
        count = message.count;
        countEl.textContent = count;
    }
});
