fetch('/api/session-data')
    .then(response => response.json())
    .then(data => {
    sessionStorage.setItem('username', data.username);
    sessionStorage.setItem('privateKey', data.privateKey);
    sessionStorage.setItem('publicKey', data.publicKey);
    })
    .catch(error => console.error('Error fetching session data:', error));

// Helper functions for encryption
// Helper: Convert string to ArrayBuffer
function str2ab(str) {
    const buf = new ArrayBuffer(str.length);
    const bufView = new Uint8Array(buf);
    for (let i = 0, strLen = str.length; i < strLen; i++) {
    bufView[i] = str.charCodeAt(i);
    }
    return buf;
}
// Helper: Convert ArrayBuffer to base64
function ab2b64(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
// Helper: Import PEM public key to CryptoKey
async function importRsaPublicKey(pem) {
    // Remove header/footer and line breaks
    const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\\s+/g, '');
    const binaryDer = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return await window.crypto.subtle.importKey(
    'spki',
    binaryDer.buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
    );
}

// Encrypt message and AES key
async function encryptAndSendMessage({ user, recipient, message}) {
    // 1. Generate AES key
    const aesKey = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
    );

    // 2. Encrypt message with AES
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    str2ab(message)
    );

    // 3. Import your public key and recipient's public key
    const myPublicKeyPem = sessionStorage.getItem('publicKey');
    const recipientPublicKeyPem = await fetch(`/api/userkey?name=${activeUser}`).then(res => res.text());
    const myPublicKey = await importRsaPublicKey(myPublicKeyPem);
    const recipientPublicKey = await importRsaPublicKey(recipientPublicKeyPem);

    // 4. Export AES key as raw
    const rawAesKey = await window.crypto.subtle.exportKey('raw', aesKey);

    // 5. Encrypt AES key with both public keys
    const aesKeyForMe = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    myPublicKey,
    rawAesKey
    );
    const aesKeyForRecipient = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    recipientPublicKey,
    rawAesKey
    );

    // 6. Prepare message object
    const payload = {
        user,
        recipient,
        message: ab2b64(ciphertext),
        timestamp: Date.now(),
        iv: ab2b64(iv),
        key1: ab2b64(aesKeyForMe),
        key2: ab2b64(aesKeyForRecipient)
    };

    // 7. Send to backend (example POST)
    fetch('/api/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
}

// Decrypt and display a message from the database
async function decryptAndDisplayMessage({ ciphertext_message, iv, AESkey_encrypted, sender }) {
    // 1. Import your private key from PEM
    const myPrivateKeyPem = sessionStorage.getItem('privateKey');
    const myPrivateKey = await importRsaPrivateKey(myPrivateKeyPem);

    // 2. Decode base64 AES key and IV
    const encryptedAesKeyBuf = Uint8Array.from(atob(AESkey_encrypted), c => c.charCodeAt(0)).buffer;
    const ivBuf = Uint8Array.from(atob(iv), c => c.charCodeAt(0));
    const ciphertextBuf = Uint8Array.from(atob(ciphertext_message), c => c.charCodeAt(0)).buffer;

    // 3. Decrypt AES key with your private key
    const rawAesKey = await window.crypto.subtle.decrypt(
        { name: 'RSA-OAEP' },
        myPrivateKey,
        encryptedAesKeyBuf
    );

    // 4. Import AES key
    const aesKey = await window.crypto.subtle.importKey(
        'raw',
        rawAesKey,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
    );

    // 5. Decrypt message
    const decryptedBuf = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: ivBuf },
        aesKey,
        ciphertextBuf
    );
    const decoder = new TextDecoder();
    const plaintext = decoder.decode(decryptedBuf);

    // 6. Display message (append to chat)
    (conversations[sender] = conversations[sender] || []).push({ from: sender, text: plaintext });
    renderMessages(sender);
}

// Helper: Import PEM private key to CryptoKey
async function importRsaPrivateKey(pem) {
    const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
    const binaryDer = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return await window.crypto.subtle.importKey(
        'pkcs8',
        binaryDer.buffer,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        false,
        ['decrypt']
    );
}




const chatList   = document.getElementById('chatList');
const search     = document.querySelector('input[name="userSearch"]');
const messagesEl = document.getElementById('messages');
const activeName = document.getElementById('chatList').querySelector('.chat-item.active');
const composer   = document.getElementById('composer');
const messageInp = document.getElementById('messageInput');

let activeUser = activeName.textContent;
let user = sessionStorage.getItem('username') || 'user';
activeName.textContent = activeUser;

function renderMessages(user) {
    messagesEl.innerHTML = '';
    const msgs = conversations[user] || [];
    msgs.forEach(m => {
    const wrap = document.createElement('div');
    wrap.className = 'msg' + (m.from === 'me' ? ' me' : '');
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = m.text;
    wrap.appendChild(bubble);
    messagesEl.appendChild(wrap);
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

function setActive(user) {
    activeUser = user;
    activeName.textContent = user;
    Array.from(chatList.children).forEach(ci => ci.classList.toggle('active', ci.dataset.username === user));
    renderMessages(user);
}

// Click to switch chats
chatList.addEventListener('click', (e) => {
    const row = e.target.closest('.chat-item');
    if (!row) return;
    setActive(row.dataset.username);
});

// Filter list by username
search.addEventListener('input', function () {
    const q = this.value.toLowerCase().trim();
    Array.from(chatList.children).forEach(ci => {
    const name = (ci.dataset.username || '').toLowerCase();
    ci.style.display = name.includes(q) ? '' : 'none';
    });
});

// Send a message
composer.addEventListener('submit', async function (e) {
    e.preventDefault();
    const text = messageInp.value.trim();
    if (!text) return;
    await encryptAndSendMessage({
    user: sessionStorage.getItem('username'),
    recipient: activeUser,
    message: text,
    });
    messageInp.value = '';
    renderMessages(activeUser);
});

// Initial paint
renderMessages(activeUser);