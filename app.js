const API_URL = "https://chat.joelsiervas.online/messages";

const chatContainer = document.getElementById("chatContainer");
const messagesEl = document.getElementById("messages");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const usernameInput = document.getElementById("username");
const charCount = document.getElementById("charCount");

let lastMessagesHash = "";
let isSending = false;

function saveUsername() {
  localStorage.setItem("chat_username", usernameInput.value.trim());
}

function loadUsername() {
  const saved = localStorage.getItem("chat_username");
  if (saved) usernameInput.value = saved;
}

function updateCharCount() {
  charCount.textContent = `${messageInput.value.length}/140`;
  charCount.style.color = messageInput.value.length >= 140 ? "#f87171" : "";
}

function autoResizeTextarea() {
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 130)}px`;
}

function isNearBottom() {
  const threshold = 100;
  return chatContainer.scrollHeight - chatContainer.scrollTop - chatContainer.clientHeight < threshold;
}

function scrollToBottom() {
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function extractUrls(text) {
  const regex = /(https?:\/\/[^\s]+)/gi;
  return text.match(regex) || [];
}

function isImageUrl(url) {
  return /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?.*)?$/i.test(url);
}

function createPreview(url) {
  if (isImageUrl(url)) {
    return `
      <div class="preview image">
        <img src="${url}" alt="preview" loading="lazy" />
      </div>
    `;
  }

  let hostname = url;
  try {
    hostname = new URL(url).hostname;
  } catch (_) {}

  return `
    <a class="preview link" href="${url}" target="_blank" rel="noopener noreferrer">
      <div class="preview-link-title">Vista previa del enlace</div>
      <div class="preview-link-url">${hostname}</div>
    </a>
  `;
}

function linkifyText(text) {
  const safeText = escapeHtml(text);
  return safeText.replace(
    /(https?:\/\/[^\s]+)/gi,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
  );
}

function renderMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    messagesEl.innerHTML = `<div class="empty-state">No hay mensajes todavía.</div>`;
    return;
  }

  const currentUser = usernameInput.value.trim().toLowerCase();

  messagesEl.innerHTML = messages.map((msg) => {
    const user = (msg.user || "Anónimo").trim();
    const text = (msg.text || "").trim();

    const urls = extractUrls(text);
    const previews = urls.slice(0, 2).map(createPreview).join("");

    const mine = currentUser && user.toLowerCase() === currentUser;

    return `
      <div class="message-row ${mine ? "mine" : ""}">
        <div class="message-bubble">
          <div class="message-user">${escapeHtml(user)}</div>
          <div class="message-text">${linkifyText(text)}</div>
          ${previews}
        </div>
      </div>
    `;
  }).join("");
}

async function fetchMessages() {
  const shouldStickToBottom = isNearBottom();

  try {
    const res = await fetch(API_URL);
    const data = await res.json();

    const newHash = JSON.stringify(data);
    if (newHash !== lastMessagesHash) {
      lastMessagesHash = newHash;
      renderMessages(data);

      if (shouldStickToBottom) {
        scrollToBottom();
      }
    }
  } catch (error) {
    console.error("Error cargando mensajes:", error);
  }
}

async function sendMessage(user, text) {
  // Opción 1: enviar JSON
  const body = JSON.stringify({ user, text });

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body
  });

  if (!res.ok) {
    throw new Error("No se pudo enviar el mensaje");
  }
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (isSending) return;

  const user = usernameInput.value.trim();
  const text = messageInput.value.trim();

  if (!user) {
    alert("Escribe tu nombre.");
    usernameInput.focus();
    return;
  }

  if (!text) return;

  if (text.length > 140) {
    alert("El mensaje no puede pasar de 140 caracteres.");
    return;
  }

  try {
    isSending = true;
    await sendMessage(user, text);
    messageInput.value = "";
    updateCharCount();
    autoResizeTextarea();
    await fetchMessages();
    scrollToBottom();
  } catch (error) {
    console.error(error);
    alert("Error al enviar el mensaje.");
  } finally {
    isSending = false;
  }
});

messageInput.addEventListener("input", () => {
  updateCharCount();
  autoResizeTextarea();
});

messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    chatForm.requestSubmit();
  }
});

usernameInput.addEventListener("input", saveUsername);

loadUsername();
updateCharCount();
autoResizeTextarea();
fetchMessages();
setInterval(fetchMessages, 3000);