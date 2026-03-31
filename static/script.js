let currentChatId = null;

function newChat() {
    currentChatId = null;
    document.getElementById("messages").innerHTML = "";
    document.getElementById("welcome").style.display = "flex";
}

function loadChat(chatId) {
    currentChatId = chatId;
    document.getElementById("welcome").style.display = "none";

    fetch(`/chat/${chatId}`)
        .then(res => res.json())
        .then(data => {
            const box = document.getElementById("messages");
            box.innerHTML = "";
            data.messages.forEach(m => {
                box.innerHTML += `<div class="${m.role}">${m.content}</div>`;
            });
            box.scrollTop = box.scrollHeight;
        });
}

function addChatToSidebar(chatId, title) {
    const list = document.querySelector(".chat-history");
    const div = document.createElement("div");
    div.className = "chat-item";
    div.dataset.id = chatId;
    div.innerText = title;
    div.onclick = () => loadChat(chatId);
    div.ondblclick = () => renameChat(div);
    list.prepend(div);
}

function sendMessage() {
    const input = document.getElementById("userInput");
    const msg = input.value.trim();
    if (!msg) return;

    document.getElementById("welcome").style.display = "none";
    input.value = "";

    fetch("/chat", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ message: msg, chat_id: currentChatId })
    })
    .then(res => res.json())
    .then(data => {
        currentChatId = data.chat_id;

        if (data.new_chat) {
            addChatToSidebar(data.chat_id, data.title);
        }

        const box = document.getElementById("messages");
        box.innerHTML += `
            <div class="user">${msg}</div>
            <div class="assistant">${data.reply}</div>
        `;
        box.scrollTop = box.scrollHeight;
    });
}

function renameChat(el) {
    const chatId = el.dataset.id;
    const oldTitle = el.innerText;

    const input = document.createElement("input");
    input.value = oldTitle;
    input.className = "rename-input";

    el.innerHTML = "";
    el.appendChild(input);
    input.focus();

    input.onblur = () => saveRename(chatId, input.value, el);
    input.onkeydown = (e) => {
        if (e.key === "Enter") {
            saveRename(chatId, input.value, el);
        }
    };
}

function saveRename(chatId, title, el) {
    title = title.trim() || "New Chat";

    fetch(`/chat/${chatId}/rename`, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ title })
    });

    el.innerText = title;
}
