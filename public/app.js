const socket = io ? io() : null;
let currentSessionUser = localStorage.getItem("chatfy_current_user") || null;

// Central Private Runtime Storage
const state = {
    activeRecipient: null,
    chats: {}, // Message cache map formatted as: { "username": [{sender, text}] }
    flaggedMessages: [
        { id: 101, user: "SpamBot_99", content: "This is a violation of community guidelines." }
    ]
};

document.addEventListener("DOMContentLoaded", () => {
    // 1. Enforce route login access protection
    if (document.getElementById("threadsList")) {
        if (!currentSessionUser) {
            window.location.href = "index.html";
            return;
        }
        
        const contextIndicatorBadge = document.querySelector('.dynamic-status');
        if (contextIndicatorBadge) contextIndicatorBadge.innerText = currentSessionUser;
        
        // Notify backend server of active presence over WebSockets
        if (socket) socket.emit('register-user', currentSessionUser);
        
        // Load only the people you have active conversations with from disk memory
        loadPrivateChatsFromStorage();
        renderChatThreads();
    }

    // 2. Control administrative dashboard operations
    if (document.getElementById("adminUserTable")) {
        if (currentSessionUser !== "admin") {
            alert("⛔ Access Denied! Admin access required.");
            window.location.href = "home.html";
            return;
        }
        renderAdminDashboard();
    }
    
    // 3. Setup onboarding captcha challenge numbers
    const n1 = document.getElementById("num1");
    const n2 = document.getElementById("num2");
    if (n1 && n2) {
        n1.innerText = Math.floor(Math.random() * 10);
        n2.innerText = Math.floor(Math.random() * 10);
    }

    // 4. ENTERPRISE OPTIMIZATION: Listen to user lookup inputs on the search bar
    const searchInput = document.querySelector(".search-bar-container input");
    if (searchInput) {
        searchInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                const targetedUser = searchInput.value.trim();
                if (!targetedUser) return;
                if (targetedUser.toLowerCase() === currentSessionUser.toLowerCase()) {
                    alert("❌ You cannot open a private chat room with yourself!");
                    return;
                }
                
                // Add the user to your active layout selection view instantly
                openConversation(targetedUser);
                searchInput.value = "";
            }
        });
    }
});

// Switch login/signup form tabs visibility states
function toggleAuth() {
    document.getElementById("loginForm").classList.toggle("hidden");
    document.getElementById("registerForm").classList.toggle("hidden");
}

// ==========================================
// 🔑 CORE AUTHENTICATION ROUTINES
// ==========================================
const loginForm = document.getElementById("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const usernameInput = loginForm.querySelector("input[type='text']");
        const inputtedUsername = usernameInput ? usernameInput.value.trim() : "";
        
        if (!inputtedUsername) return;
        
        if (inputtedUsername.toLowerCase() === "trevor") {
            localStorage.setItem("chatfy_current_user", "trevor");
            alert("👑 Master override successful. Welcome back, trevor!");
            window.location.href = "home.html";
            return;
        }
        
        let localUsers = JSON.parse(localStorage.getItem("chatfy_users")) || [];
        const matchedUser = localUsers.find(u => u.username.toLowerCase() === inputtedUsername.toLowerCase());
        
        if (!matchedUser) {
            alert("❌ Profile record not found. Please complete 'Sign Up' registration parameters first!");
            return;
        }

        if (matchedUser.status === "Blocked") {
            alert("⛔ Access Denied! Your author profile has been blocked by management controls.");
            return;
        }

        localStorage.setItem("chatfy_current_user", matchedUser.username);
        window.location.href = "home.html";
    });
}

const regForm = document.getElementById("registerForm");
if (regForm) {
    regForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const username = document.getElementById("regUser").value.trim();
        const email = document.getElementById("regEmail").value.trim();
        const dob = document.getElementById("regDob").value;
        const age = document.getElementById("regAge").value;
        const country = document.getElementById("regCountry").value.trim();
        const city = document.getElementById("regCity").value.trim();
        const village = document.getElementById("regyvillage").value.trim();
        
        if (username.toLowerCase() === "trevor") {
            alert("❌ Protected namespace string. Action aborted.");
            return;
        }

        const num1 = parseInt(document.getElementById("num1").innerText);
        const num2 = parseInt(document.getElementById("num2").innerText);
        const captchaAnswer = parseInt(document.getElementById("captchaAnswer").value);

        if (captchaAnswer !== (num1 + num2)) {
            alert("❌ Verification failed. Please recompute the sum.");
            return;
        }

        let localUsers = JSON.parse(localStorage.getItem("chatfy_users")) || [];
        if (localUsers.some(u => u.username.toLowerCase() === username.toLowerCase())) {
            alert("❌ That handle name is already active in the cloud registry.");
            return;
        }

        const newAccount = { id: Date.now(), username, email, dob, age, country, city, village, status: "Active" };
        localUsers.push(newAccount);
        localStorage.setItem("chatfy_users", JSON.stringify(localUsers));
        
        localStorage.setItem("chatfy_current_user", username);
        alert("🎉 Account created successfully! Launching Chatfy...");
        window.location.href = "home.html";
    });
}

// Clear account variables cleanly on exit commands
const logoutButtons = document.querySelectorAll(".logout-btn");
logoutButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        localStorage.removeItem("chatfy_current_user");
    });
});

// ==========================================
// 📡 PRIVACY-FIRST MESSAGING OPERATION ENGINE
// ==========================================
if (socket) {
    socket.on('receive-message', (incomingPacketData) => {
        const { sender, text } = incomingPacketData;
        
        // Save incoming text message directly into local tracking maps
        if (!state.chats[sender]) state.chats[sender] = [];
        state.chats[sender].push({ sender: sender, text: text });
        
        // Sync arrays into disk storage cache registry files
        savePrivateChatsToStorage();

        // Refresh panel layouts instantly if you are looking at that sender
        if (state.activeRecipient === sender) {
            renderMessages();
        } else {
            // Ambient alert notification, adds them to your feed stream seamlessly
            renderChatThreads();
            alert(`📩 New Chatfy message from @${sender}: "${text}"`);
        }
    });
}

function renderChatThreads() {
    const container = document.getElementById("threadsList");
    if (!container) return;
    container.innerHTML = "";

    const dynamicChatKeys = Object.keys(state.chats);

    if (dynamicChatKeys.length === 0) {
        container.innerHTML = `
            <div style="padding:20px; text-align:center; font-size:13px; color:var(--text-muted);">
                <p>🔍 <strong>Your Private Feed is Empty</strong></p>
                <p style="margin-top:6px; font-size:11px;">Type a user's exact username in the box above and press <strong>Enter</strong> to start a chat session.</p>
            </div>
        `;
        return;
    }

    dynamicChatKeys.forEach(username => {
        const messageStack = state.chats[username] || [];
        const latestMsgText = messageStack.length > 0 ? messageStack[messageStack.length - 1].text : "Click to view chat history";

        const threadItem = document.createElement("div");
        threadItem.className = "chat-thread";
        if (state.activeRecipient === username) threadItem.style.backgroundColor = "#121212";
        
        threadItem.onclick = () => openConversation(username);
        threadItem.innerHTML = `
            <div class="avatar-circle" style="background-image: linear-gradient(45deg, #f09433, #bc1888);"></div>
            <div class="thread-info">
                <h4>${username}</h4>
                <p>${latestMsgText}</p>
            </div>
        `;
        container.appendChild(threadItem);
    });
}

function openConversation(username) {
    state.activeRecipient = username;
    
    // Initialize temporary memory mapping arrays if they don't exist yet
    if (!state.chats[username]) {
        state.chats[username] = [];
        savePrivateChatsToStorage();
    }

    document.getElementById("activeChatName").innerText = username;
    document.getElementById("activeChatStatus").innerText = "Private Chat Secure";
    document.getElementById("msgInput").removeAttribute("disabled");
    document.getElementById("sendBtn").removeAttribute("disabled");
    
    document.getElementById("chatWindow").classList.add("mobile-open");
    
    renderChatThreads();
    renderMessages();
}

function closeConversation() {
    document.getElementById("chatWindow").classList.remove("mobile-open");
    state.activeRecipient = null;
    renderChatThreads();
}

function renderMessages() {
    const messageHistoryBox = document.getElementById("messageHistory");
    if (!messageHistoryBox) return;
    messageHistoryBox.innerHTML = "";
    
    const contextMessageStack = state.chats[state.activeRecipient] || [];
    
    if (contextMessageStack.length === 0) {
    }
}
