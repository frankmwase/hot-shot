# Screenshot Recorder Extension

A powerful Chromium browser extension designed for capturing high-quality screenshot sequences and converting them into professional-grade videos and PDF reports. This tool is built for developers, designers, and QA testers who need to document user flows, create tutorials, or report bugs with visual evidence.

## Features

- **Smart Screen Capture**: Automatically captures screenshots on clicks, form submissions, and navigation events.
- **Visual Feedback**: Provides immediate visual confirmation (screen flash) upon capture.
- **Video Export**: Generates WebM videos with smooth cross-dissolve transitions between screenshots.
  - **Click Indicators**: Visualizes user interactions with pulsing indicators.
  - **Watermarking**: Adds timestamp overlays to every frame for accurate tracking.
- **PDF Export**: Compiles session screenshots into a structured PDF report with metadata and clickable links.
- **ZIP Download**: options to download raw screenshot images in a ZIP archive.
- **Offscreen Processing**: Utilizes Chrome's Offscreen API for heavy rendering tasks (Video/PDF generation) to ensure the main browser interface remains responsive.

## Installation

1.  Clone this repository or download the source code.
2.  Open your Chromium-based browser (Chrome, Edge, Brave, etc.).
3.  Navigate to `chrome://extensions`.
4.  Enable **Developer mode** in the top right corner.
5.  Click **Load unpacked**.
6.  Select the directory containing the extension files.

## Usage

1.  **Start Recording**: Click the extension icon and press "Start Recording". The badge will pulse red to indicate activity.
2.  **Interact**: Navigate through your target website. The extension will automatically capture screenshots as you interact (click, submit forms) or change pages.
3.  **Stop Recording**: Click the extension icon and press "Stop Recording".
4.  **Export**:
    - **Download ZIP**: Get all raw PNG images.
    - **Export PDF**: Generate a document with screenshots, timestamps, and URLs.
    - **Export Video**: Create a timestamped video walkthrough of your session.

## Architecture

This extension employs a modern Service Worker architecture (Manifest V3):

- **Background Service Worker**: Manages recording state and coordinates communication.
- **Content Script**: Injects into pages to detect user interactions and provide visual feedback.
- **Offscreen Document**: Handles resource-intensive tasks like video encoding (Canvas API) and PDF generation (jsPDF) to prevent blocking the main thread.
- **IndexedDB**: locally stores high-resolution screenshot data during the session.

## Privacy

All data is processed locally within your browser. Screenshots are stored in the browser's IndexedDB and are cleared when a new recording session starts. No data is transmitted to external servers.

## License

[MIT License](LICENSE)
