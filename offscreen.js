// Offscreen script for intensive tasks (stitching, ZIP, Video)

// Helper to convert Blob to Base64 Data URL
function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
    if (message.type === 'PROCESS_EXPORT_ZIP') {
        const zipBlob = await generateZip();
        const dataUrl = await blobToDataURL(zipBlob);
        chrome.runtime.sendMessage({ type: 'DOWNLOAD_ZIP', dataUrl });
    } else if (message.type === 'PROCESS_EXPORT_VIDEO') {
        const videoBlob = await generateVideo();
        const dataUrl = await blobToDataURL(videoBlob);
        chrome.runtime.sendMessage({ type: 'DOWNLOAD_VIDEO', dataUrl });
    }
});

async function generateZip() {
    const db = await initDB();
    const screenshots = await db.getAll('screenshots');
    const zip = new JSZip();

    screenshots.forEach((s, index) => {
        const base64Data = s.data.split(',')[1];
        zip.file(`screenshot_${index + 1}_${s.eventType}.png`, base64Data, { base64: true });
    });

    return await zip.generateAsync({ type: 'blob' });
}

async function generateVideo() {
    const db = await initDB();
    const screenshots = await db.getAll('screenshots');

    // Canvas approach: Draw each image to canvas and use MediaRecorder
    const canvas = document.getElementById('exportCanvas');
    const ctx = canvas.getContext('2d');

    // Set canvas size based on first image
    if (screenshots.length === 0) return null;

    const firstImg = await loadImage(screenshots[0].data);
    canvas.width = firstImg.width;
    canvas.height = firstImg.height;

    const stream = canvas.captureStream(10); // 10 FPS
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];

    recorder.ondataavailable = e => chunks.push(e.data);

    return new Promise(async (resolve) => {
        recorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            resolve(blob);
        };

        recorder.start();

        for (const s of screenshots) {
            const img = await loadImage(s.data);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            await new Promise(r => setTimeout(r, 500)); // Show each frame for 500ms
        }

        recorder.stop();
    });
}

function loadImage(src) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.src = src;
    });
}
