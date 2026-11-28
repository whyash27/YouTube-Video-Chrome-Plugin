# 🎬 YouTube Video AI Chatbot - Chrome Plugin

A lightweight, modern Chrome Extension (Manifest V3) that injects an AI chatbot directly into your YouTube watch page. It automatically reads the current video ID, fetches its transcript, and allows you to ask questions, request summaries, and extract key insights without leaving the video tab.

---
Preview
![](https://github.com/whyash27/YouTube-Video-Chrome-Plugin/blob/main/Screenshot%202026-11-28%20135726.png)

## 🌟 Features

- **In-Tab Floating UI:** Adds an unobtrusive **Ask AI** floating button at the bottom right of any YouTube video page.
- **Single Page App (SPA) Support:** Automatically tracks video changes when navigating YouTube without needing a full page reload (`yt-navigate-finish` listener).
- **Auto Video Detection:** Instantly detects the `v=<video_id>` parameter and displays a badge of the current video.
- **Quick Action Chips:** One-click prompts for common requests:
  - 📝 *Summarize* (3-5 bullet points)
  - 🔑 *Key Takeaways*
  - 💡 *Main Topics*
- **Local RAG Integration:** Queries your local FastAPI RAG server (`http://localhost:8000`) powered by LangChain, Google Gemini embeddings, FAISS vector search, and Groq LLMs.
- **Error Resilient:** Informs the user if the backend server is offline or if transcripts are disabled for the video.

---

## 🏗️ Architecture

```text
┌────────────────────────────────────────────────────────┐
│                   Google Chrome Tab                    │
│                                                        │
│   YouTube Video Page (https://www.youtube.com/watch)   │
│   ┌────────────────────────────────────────────────┐   │
│   │                                                │   │
│   │              YouTube Video Player              │   │
│   │                                                │   │
│   └────────────────────────────────────────────────┘   │
│                                                        │
│   [ Injected Content Script (content.js / .css) ]      │
│      ├── Floating "Ask AI" Trigger Button              │
│      └── Dark-Mode Chatbot Drawer                      │
└───────────────────────────┬────────────────────────────┘
                            │ HTTP POST /api/chat
                            ▼
┌────────────────────────────────────────────────────────┐
│         Local FastAPI Backend (server.py:8000)         │
│  ├── Transcript Extractor (youtube-transcript-api)     │
│  ├── Text Chunking (RecursiveCharacterTextSplitter)    │
│  ├── Embeddings & Vector Search (Gemini + FAISS)       │
│  └── Inference Engine (ChatGroq / openai/gpt-oss-20b)  │
└────────────────────────────────────────────────────────┘
```

---

## 📂 Extension Directory Structure

```text
extension/
├── manifest.json       # Manifest V3 extension configuration & permissions
├── content.js          # Injected logic (DOM injection, SPA routing, API fetch)
├── content.css         # Modern YouTube-matching dark theme styles
└── icons/              # Extension icons
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## 🚀 Installation & Setup

### Step 1: Start the Local Backend Server
The extension sends queries to the local Python RAG server. Make sure it is running:

```powershell
# Open terminal in the project root (D:\YouTubeChatbot)
.\venv\Scripts\Activate.ps1
python server.py
```
*The server will be live at `http://127.0.0.1:8000`.*

### Step 2: Load the Extension in Google Chrome
1. Open Google Chrome.
2. In the URL bar, go to:
   ```text
   chrome://extensions
   ```
3. In the top-right corner, toggle **Developer mode** to **ON**.
4. Click the **Load unpacked** button in the top-left corner.
5. In the folder picker dialog, select the `extension` folder:
   ```text
   D:\YouTubeChatbot\extension
   ```
6. You will see **YouTube Video AI Chatbot** appear in your installed extensions list.

---

## 💻 How to Use

1. Navigate to any YouTube video (e.g. `https://www.youtube.com/watch?v=oX7OduG1YmI`).
2. A red floating **Ask AI** button will appear at the bottom-right corner of the window.
3. Click **Ask AI** to open the chat panel.
4. Click any quick prompt chip (e.g. *📝 Summarize*) or type your own question in the input box and press **Enter**.
5. When you click on another video recommendation, the chatbot automatically detects the new video and resets the chat context for that video.

---

## 🔧 Configuration & Customization

- **Change Backend URL:** If your backend runs on a different port or host, edit `SERVER_URL` in [content.js](file:///d:/YouTubeChatbot/extension/content.js#L2):
  ```javascript
  const SERVER_URL = "http://localhost:8000";
  ```
- **Customize Styling:** Edit [content.css](file:///d:/YouTubeChatbot/extension/content.css) to tweak the colors, drawer width, position, or font styles.
- **Updating the Extension after changes:**
  After editing any file in `extension/`, go to `chrome://extensions` and click the **Reload (🔄)** icon on the extension card.

---

## 🛡️ Troubleshooting

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| **"Cannot reach local backend server"** | `server.py` is not running. | Run `python server.py` in your terminal. Verify by visiting `http://localhost:8000/api/health`. |
| **"Transcripts are disabled"** | The video creator turned off captions/transcripts. | Try another video that has English captions enabled. |
| **Ask AI button not visible** | You are on the YouTube homepage or search page. | The button only appears on `/watch?v=...` video pages. |
| **Changes to code not showing** | Chrome cached the old extension files. | Go to `chrome://extensions` and click the refresh button on the extension. |
