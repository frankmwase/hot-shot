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
    } else if (message.type === 'PROCESS_EXPORT_PDF') {
        const pdfDataUrl = await generatePDF();
        chrome.runtime.sendMessage({ type: 'DOWNLOAD_PDF', dataUrl: pdfDataUrl });
    }
});

async function generatePDF() {
    const db = await initDB();
    const screenshots = await db.getAll('screenshots');

    if (screenshots.length === 0) return null;

    // Access jsPDF from the global window object (loaded via script tag)
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [window.screen.width, window.screen.height] // Use screen size or standard 1920x1080
    });

    for (let i = 0; i < screenshots.length; i++) {
        const s = screenshots[i];
        if (i > 0) doc.addPage();

        const img = await loadImage(s.data);

        // Fit image to page (maintain aspect ratio)
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const ratio = Math.min(pageWidth / img.width, pageHeight / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        const x = (pageWidth - w) / 2;
        const y = (pageHeight - h) / 2;

        doc.addImage(s.data, 'PNG', x, y, w, h);

        // Add metadata overlay
        doc.setFontSize(12);
        doc.setTextColor(255, 255, 255);
        doc.setFillColor(0, 0, 0);

        // Background for text
        const timestamp = s.details && s.details.timestamp ? s.details.timestamp : s.timestamp;
        const text = `Time: ${new Date(timestamp).toLocaleString()} | Type: ${s.eventType}`;
        const textWidth = doc.getTextWidth(text);
        doc.rect(10, pageHeight - 30, textWidth + 10, 20, 'F');
        doc.text(text, 15, pageHeight - 16);

        // Link
        if (s.details && s.details.url) {
            doc.setTextColor(100, 149, 237);
            doc.textWithLink('Link', 15, pageHeight - 40, { url: s.details.url });
        }
    }

    return doc.output('datauristring');
}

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

    if (screenshots.length === 0) return null;

    const canvas = document.getElementById('exportCanvas');
    const ctx = canvas.getContext('2d');

    // Load first image to set dimensions
    const firstImg = await loadImage(screenshots[0].data);
    canvas.width = firstImg.width;
    canvas.height = firstImg.height;

    // Configuration
    const FPS = 30;
    const FRAME_DURATION = 1000 / FPS;
    const STATIC_DURATION_MS = 1000;
    const TRANSITION_DURATION_MS = 500;
    const STATIC_FRAMES = Math.round(STATIC_DURATION_MS / FRAME_DURATION);
    const TRANSITION_FRAMES = Math.round(TRANSITION_DURATION_MS / FRAME_DURATION);

    const stream = canvas.captureStream(FPS);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm; codecs=vp9' });
    const chunks = [];

    recorder.ondataavailable = e => chunks.push(e.data);

    return new Promise(async (resolve) => {
        recorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            resolve(blob);
        };

        recorder.start();

        // Helper to draw a frame
        function drawFrame(img, opacity, screenshotData, pulseFactor = 0) {
            ctx.globalAlpha = opacity;
            ctx.drawImage(img, 0, 0);

            // Reset alpha for overlays
            ctx.globalAlpha = 1.0;

            // 1. Watermark
            if (opacity > 0.5) { // Only draw overlays if this image is dominant
                const timestamp = screenshotData.details && screenshotData.details.timestamp ? screenshotData.details.timestamp : screenshotData.timestamp;
                const date = new Date(timestamp).toLocaleString();
                ctx.font = '20px sans-serif';
                ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
                ctx.strokeStyle = 'black';
                ctx.lineWidth = 3;
                ctx.textAlign = 'right';
                ctx.strokeText(date, canvas.width - 20, canvas.height - 20);
                ctx.fillText(date, canvas.width - 20, canvas.height - 20);
            }

            // 2. Click Indicator
            if (screenshotData.eventType === 'click' && screenshotData.details.x && opacity > 0.5) {
                const { x, y } = screenshotData.details;
                ctx.beginPath();
                ctx.arc(x, y, 20 + (pulseFactor * 10), 0, 2 * Math.PI);
                ctx.fillStyle = `rgba(255, 0, 0, ${0.5 - (pulseFactor * 0.2)})`;
                ctx.fill();
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }

        for (let i = 0; i < screenshots.length; i++) {
            const currentData = screenshots[i];
            const currentImg = await loadImage(currentData.data);
            const nextData = screenshots[i + 1] ? screenshots[i + 1] : null;
            const nextImg = nextData ? await loadImage(nextData.data) : null;

            // Phase 1: Static Display (with Click Pulse)
            for (let f = 0; f < STATIC_FRAMES; f++) {
                // Pulse factor goes 0 -> 1 -> 0
                const pulse = Math.sin((f / STATIC_FRAMES) * Math.PI);

                ctx.clearRect(0, 0, canvas.width, canvas.height);
                drawFrame(currentImg, 1.0, currentData, pulse);

                await new Promise(r => setTimeout(r, FRAME_DURATION));
            }

            // Phase 2: Transition (Cross-Dissolve)
            if (nextImg) {
                for (let f = 0; f < TRANSITION_FRAMES; f++) {
                    const alpha = f / TRANSITION_FRAMES;

                    ctx.clearRect(0, 0, canvas.width, canvas.height);

                    // Draw current fading out
                    drawFrame(currentImg, 1.0 - alpha, currentData);

                    // Draw next fading in
                    drawFrame(nextImg, alpha, nextData);

                    await new Promise(r => setTimeout(r, FRAME_DURATION));
                }
            }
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
