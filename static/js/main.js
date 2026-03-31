let currentChatId = null;
let selectedImage = null;

document.addEventListener('DOMContentLoaded', () => {
    loadChatSessions();
    
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const newChatBtn = document.getElementById('newChatBtn');
    const imageInput = document.getElementById('imageInput');

    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    imageInput.addEventListener('change', handleImageSelect);

    // Auto-expand textarea
    messageInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
    });

    newChatBtn.addEventListener('click', () => {
        startNewChat();
        if (window.innerWidth < 768) toggleSidebar();
    });

    // Close dropdowns on outside click
    window.onclick = function(event) {
        if (!event.target.matches('.menu-trigger')) {
            const dropdowns = document.getElementsByClassName("menu-dropdown");
            for (let i = 0; i < dropdowns.length; i++) {
                dropdowns[i].classList.remove('show');
            }
        }
        // Close sidebar on backdrop click
        if (event.target.id === 'sidebarBackdrop') {
            toggleSidebar();
        }
    };
});

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    sidebar.classList.toggle('show');
    backdrop.classList.toggle('show');
}

function handleImageSelect(e) {
    const file = e.target.files[0];
    if (file) {
        selectedImage = file;
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('previewImg').src = e.target.result;
            document.getElementById('imagePreview').classList.remove('hidden');
        };
        reader.readAsDataURL(file);
    }
}

function removeImage() {
    selectedImage = null;
    document.getElementById('imageInput').value = '';
    document.getElementById('imagePreview').classList.add('hidden');
    document.getElementById('previewImg').src = '';
}

async function loadChatSessions() {
    try {
        const response = await fetch('/chats');
        const chats = await response.json();
        const chatList = document.getElementById('chatList');
        chatList.innerHTML = '';

        chats.forEach(chat => {
            const chatEl = document.createElement('div');
            chatEl.className = `p-3 mb-1 rounded-xl cursor-pointer transition-all flex items-center space-x-3 group relative ${currentChatId === chat._id ? 'bg-blue-600/20 text-blue-400 border border-blue-500/20' : 'text-slate-400 hover:bg-slate-800 border border-transparent'}`;
            chatEl.innerHTML = `
                ${chat.is_pinned ? '📌' : ''}
                <svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
                <div class="truncate text-xs font-medium flex-1">${chat.title || 'New Chat'}</div>
                
                <button onclick="toggleMenu(event, '${chat._id}')" class="menu-trigger opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-700 rounded transition-opacity">
                    <svg class="h-4 w-4 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                    </svg>
                </button>

                <div id="menu-${chat._id}" class="menu-dropdown text-xs">
                    <div onclick="pinChat('${chat._id}')" class="p-2 hover:bg-slate-700 flex items-center space-x-2">
                        <span>${chat.is_pinned ? 'Unpin' : 'Pin'}</span>
                    </div>
                    <div onclick="renameChat('${chat._id}', '${chat.title}')" class="p-2 hover:bg-slate-700 flex items-center space-x-2">
                        <span>Rename</span>
                    </div>
                    <div onclick="archiveChat('${chat._id}')" class="p-2 hover:bg-slate-700 flex items-center space-x-2">
                        <span>Archive</span>
                    </div>
                    <div onclick="deleteChat('${chat._id}')" class="p-2 hover:bg-red-500/20 text-red-400 flex items-center space-x-2">
                        <span>Delete</span>
                    </div>
                </div>
            `;
            chatEl.onclick = (e) => {
                if (!e.target.closest('.menu-trigger') && !e.target.closest('.menu-dropdown')) {
                    loadChat(chat._id);
                    if (window.innerWidth < 768) toggleSidebar();
                }
            };
            chatList.appendChild(chatEl);
        });
    } catch (error) {
        console.error('Error loading chats:', error);
    }
}

function toggleMenu(e, chatId) {
    e.stopPropagation();
    const dropdowns = document.getElementsByClassName("menu-dropdown");
    for (let i = 0; i < dropdowns.length; i++) {
        if (dropdowns[i].id !== `menu-${chatId}`) {
            dropdowns[i].classList.remove('show');
        }
    }
    document.getElementById(`menu-${chatId}`).classList.toggle('show');
}

async function renameChat(chatId, oldTitle) {
    const newTitle = prompt("Enter new title:", oldTitle);
    if (newTitle && newTitle !== oldTitle) {
        await fetch('/rename-chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, title: newTitle })
        });
        loadChatSessions();
    }
}

async function deleteChat(chatId) {
    if (confirm("Are you sure you want to delete this chat?")) {
        await fetch('/delete-chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId })
        });
        if (currentChatId === chatId) startNewChat();
        loadChatSessions();
    }
}

async function pinChat(chatId) {
    await fetch('/pin-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId })
    });
    loadChatSessions();
}

async function archiveChat(chatId) {
    await fetch('/archive-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId })
    });
    loadChatSessions();
}

async function loadChat(chatId) {
    currentChatId = chatId;
    document.querySelectorAll('.menu-dropdown').forEach(d => d.classList.remove('show'));
    document.getElementById('welcomeScreen').classList.add('hidden');
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.classList.remove('hidden');
    chatMessages.innerHTML = `
        <div class="flex items-center justify-center p-12">
            <div class="animate-spin rounded-full h-8 w-8 border-t-2 border-blue-500"></div>
        </div>
    `;

    try {
        const response = await fetch(`/chat/${chatId}`);
        const chat = await response.json();
        
        chatMessages.innerHTML = '';
        chat.messages.forEach(msg => {
            appendMessage(msg.role, msg.content, msg.image);
        });
        
        requestAnimationFrame(scrollToBottom);
        loadChatSessions();
    } catch (error) {
        console.error('Error loading chat:', error);
    }
}

async function startNewChat() {
    try {
        const response = await fetch('/new-chat', { method: 'POST' });
        const data = await response.json();
        currentChatId = data.chat_id;
        
        document.getElementById('welcomeScreen').classList.remove('hidden');
        const chatMessages = document.getElementById('chatMessages');
        chatMessages.classList.add('hidden');
        chatMessages.innerHTML = '';
        document.getElementById('messageInput').value = '';
        loadChatSessions();
    } catch (error) {
        console.error('Error creating new chat:', error);
    }
}

async function sendMessage() {
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const text = messageInput.value.trim();
    
    if (!text && !selectedImage) return;

    // Disable input
    messageInput.disabled = true;
    sendBtn.disabled = true;
    sendBtn.classList.add('opacity-50', 'cursor-not-allowed');

    let imageUrl = null;
    if (selectedImage) {
        const formData = new FormData();
        formData.append('file', selectedImage);
        const uploadRes = await fetch('/upload-image', { method: 'POST', body: formData });
        const uploadData = await uploadRes.json();
        imageUrl = uploadData.url;
        removeImage();
    }

    messageInput.value = '';
    messageInput.style.height = 'auto';
    
    document.getElementById('welcomeScreen').classList.add('hidden');
    document.getElementById('chatMessages').classList.remove('hidden');

    appendMessage('user', text, imageUrl);
    scrollToBottom();

    const loadingId = appendLoadingIndicator();
    scrollToBottom();

    try {
        const response = await fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text, image: imageUrl, chat_id: currentChatId })
        });

        const data = await response.json();
        document.getElementById(loadingId).remove();

        if (data.reply) {
            currentChatId = data.chat_id;
            await appendMessageWithTyping('assistant', data.reply);
            loadChatSessions();
        }
        
    } catch (error) {
        console.error('Error sending message:', error);
        if (document.getElementById(loadingId)) document.getElementById(loadingId).remove();
        appendMessage('assistant', 'Error connecting to server.');
    } finally {
        // Re-enable input
        messageInput.disabled = false;
        sendBtn.disabled = false;
        sendBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        messageInput.focus();
    }
}

async function appendMessageWithTyping(role, content) {
    const chatMessages = document.getElementById('chatMessages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `flex w-full mb-8 justify-start animate-in slide-in-from-bottom-2 duration-500`;
    
    msgDiv.innerHTML = `
        <div class="max-w-[85%] md:max-w-[75%] flex flex-row items-start space-x-3">
            <div class="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center border bg-slate-800 border-slate-700 text-blue-400">
                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            </div>
            <div class="flex flex-col items-start">
                <div class="px-4 py-3 rounded-2xl chat-bubble-ai">
                    <div class="prose prose-invert prose-sm sm:prose-base max-w-none text-slate-200 typing-container">
                    </div>
                </div>
            </div>
        </div>
    `;
    
    chatMessages.appendChild(msgDiv);
    const container = msgDiv.querySelector('.typing-container');
    
    // Typing effect logic
    let index = 0;
    const words = content.split(' ');
    
    return new Promise((resolve) => {
        const interval = setInterval(() => {
            if (index < words.length) {
                container.innerHTML = marked.parse(words.slice(0, index + 1).join(' '));
                index++;
                scrollToBottom();
            } else {
                clearInterval(interval);
                resolve();
            }
        }, 30); // 30ms per word for smoother feeling than char-by-char
    });
}

function appendMessage(role, content, imageUrl = null) {
    const chatMessages = document.getElementById('chatMessages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `flex w-full mb-8 ${role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-500`;
    
    const isAI = role === 'assistant';
    let formattedContent = "";
    if (content) {
        if (window.marked) formattedContent = marked.parse(content);
        else formattedContent = content.replace(/\n/g, '<br>');
    }
    
    msgDiv.innerHTML = `
        <div class="max-w-[85%] md:max-w-[75%] flex ${isAI ? 'flex-row' : 'flex-row-reverse'} items-start space-x-3">
            <div class="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center border ${isAI ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-blue-600 border-blue-500 text-white'}">
                ${isAI ? '<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>' : '<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>'}
            </div>
            <div class="flex flex-col ${role === 'user' ? 'items-end' : 'items-start'}">
                ${imageUrl ? `<img src="${imageUrl}" class="chat-image rounded-xl mb-2 border border-slate-700 shadow-lg">` : ''}
                ${content ? `
                    <div class="px-4 py-3 rounded-2xl ${isAI ? 'chat-bubble-ai' : 'chat-bubble-user'}">
                        <div class="prose prose-invert prose-sm sm:prose-base max-w-none text-slate-200">
                            ${formattedContent}
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
    
    chatMessages.appendChild(msgDiv);
}

function appendLoadingIndicator() {
    const id = 'loading-' + Date.now();
    const chatMessages = document.getElementById('chatMessages');
    const msgContainer = document.createElement('div');
    msgContainer.id = id;
    msgContainer.className = `flex w-full mb-8 justify-start animate-in fade-in duration-300`;
    
    msgContainer.innerHTML = `
        <div class="max-w-[80%] flex items-start space-x-3">
            <div class="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-blue-400">
                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            </div>
            <div class="px-5 py-5 rounded-2xl bg-slate-800 border border-slate-700 flex space-x-2 items-center loading-dots">
                <div></div><div></div><div></div>
            </div>
        </div>
    `;
    
    chatMessages.appendChild(msgContainer);
    return id;
}

function scrollToBottom() {
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.scrollTo({
        top: chatMessages.scrollHeight,
        behavior: 'smooth'
    });
}
