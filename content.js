(() => {
  const SERVER_URL = "http://localhost:8000";
  let currentVideoId = null;
  let isOpen = false;
  let isProcessing = false;

  function getVideoId() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get("v");
  }

  function initUI() {
    if (document.getElementById("yt-chatbot-trigger")) return;

    // Trigger Button
    const triggerBtn = document.createElement("div");
    triggerBtn.id = "yt-chatbot-trigger";
    triggerBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <span>Ask AI</span>
    `;

    // Chat Window
    const chatWindow = document.createElement("div");
    chatWindow.id = "yt-chatbot-window";
    chatWindow.classList.add("yt-hidden");
    chatWindow.innerHTML = `
      <div class="yt-cb-header">
        <div class="yt-cb-header-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
          </svg>
          <span>Chat with Video</span>
          <span id="yt-cb-vid-badge" class="yt-cb-badge"></span>
        </div>
        <button id="yt-cb-close" class="yt-cb-close-btn" title="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="yt-cb-chips">
        <button class="yt-cb-chip" data-prompt="Can you summarize this video in 3-5 bullet points?">📝 Summarize</button>
        <button class="yt-cb-chip" data-prompt="What are the key takeaways from this video?">🔑 Key Takeaways</button>
        <button class="yt-cb-chip" data-prompt="What are the main topics discussed?">💡 Main Topics</button>
      </div>

      <div id="yt-cb-messages" class="yt-cb-messages">
        <div class="yt-cb-msg yt-cb-msg-system">Ask anything about this video's content!</div>
      </div>

      <div class="yt-cb-input-area">
        <input id="yt-cb-input" class="yt-cb-input" type="text" placeholder="Ask a question..." autocomplete="off"/>
        <button id="yt-cb-send" class="yt-cb-send-btn" title="Send">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </div>
    `;

    document.body.appendChild(triggerBtn);
    document.body.appendChild(chatWindow);

    // Event Listeners
    triggerBtn.addEventListener("click", () => toggleChat(true));
    document.getElementById("yt-cb-close").addEventListener("click", () => toggleChat(false));

    const inputEl = document.getElementById("yt-cb-input");
    const sendBtn = document.getElementById("yt-cb-send");

    sendBtn.addEventListener("click", () => handleSendMessage());
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    });

    // Quick chip clicks
    document.querySelectorAll(".yt-cb-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const prompt = chip.getAttribute("data-prompt");
        if (prompt) {
          inputEl.value = prompt;
          handleSendMessage();
        }
      });
    });
  }

  function toggleChat(open) {
    isOpen = open !== undefined ? open : !isOpen;
    const chatWindow = document.getElementById("yt-chatbot-window");
    if (chatWindow) {
      if (isOpen) {
        chatWindow.classList.remove("yt-hidden");
        document.getElementById("yt-cb-input")?.focus();
      } else {
        chatWindow.classList.add("yt-hidden");
      }
    }
  }

  function appendMessage(text, type = "assistant") {
    const messagesEl = document.getElementById("yt-cb-messages");
    if (!messagesEl) return;

    const msg = document.createElement("div");
    msg.className = `yt-cb-msg yt-cb-msg-${type}`;
    // Simple line break replacement
    msg.innerHTML = text.replace(/\n/g, "<br/>");
    messagesEl.appendChild(msg);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return msg;
  }

  async function handleSendMessage() {
    if (isProcessing) return;

    const inputEl = document.getElementById("yt-cb-input");
    const question = inputEl.value.trim();
    if (!question) return;

    const vid = getVideoId();
    if (!vid) {
      appendMessage("Please open a valid YouTube video to ask questions.", "error");
      return;
    }

    // Append User Message
    appendMessage(question, "user");
    inputEl.value = "";
    isProcessing = true;

    // Show Typing Indicator
    const messagesEl = document.getElementById("yt-cb-messages");
    const typingIndicator = document.createElement("div");
    typingIndicator.className = "yt-cb-msg yt-cb-msg-assistant yt-cb-typing";
    typingIndicator.innerHTML = `
      <div class="yt-cb-dot"></div>
      <div class="yt-cb-dot"></div>
      <div class="yt-cb-dot"></div>
    `;
    messagesEl.appendChild(typingIndicator);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    try {
      const response = await fetch(`${SERVER_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video_id: vid, question: question }),
      });

      typingIndicator.remove();

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.detail || `Server error (${response.status})`;
        appendMessage(`⚠️ ${errorMsg}`, "error");
      } else {
        const data = await response.json();
        appendMessage(data.answer, "assistant");
      }
    } catch (err) {
      typingIndicator.remove();
      appendMessage(
        "⚠️ Cannot reach local backend server.<br/>Please make sure it is running in your terminal:<br/><code>python server.py</code>",
        "error"
      );
    } finally {
      isProcessing = false;
    }
  }

  function checkPage() {
    initUI();
    const triggerBtn = document.getElementById("yt-chatbot-trigger");
    const badgeEl = document.getElementById("yt-cb-vid-badge");
    const vid = getVideoId();

    if (vid) {
      triggerBtn?.classList.remove("yt-hidden");
      if (badgeEl) badgeEl.textContent = vid;

      // Video changed
      if (currentVideoId !== vid) {
        currentVideoId = vid;
        const messagesEl = document.getElementById("yt-cb-messages");
        if (messagesEl) {
          messagesEl.innerHTML = `
            <div class="yt-cb-msg yt-cb-msg-system">
              🎬 Loaded video: <b>${vid}</b><br/>Ready to answer questions!
            </div>
          `;
        }
      }
    } else {
      triggerBtn?.classList.add("yt-hidden");
      toggleChat(false);
    }
  }

  // Handle YouTube SPA navigation
  document.addEventListener("yt-navigate-finish", checkPage);
  window.addEventListener("popstate", checkPage);

  // Initial check once DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", checkPage);
  } else {
    checkPage();
  }
})();
