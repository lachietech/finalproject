fetch('/api/session-data')
    .then(response => response.json())
    .then(data => {
        sessionStorage.setItem('username', data.username);
        sessionStorage.setItem('privateKey', data.privateKey);
        sessionStorage.setItem('publicKey', data.publicKey);
    })
    .catch(error => console.error('Error fetching session data:', error));

let user = sessionStorage.getItem('username') || 'user';
let currentConversation = null; // Default chat
let lastMessageTimestamp = 0;
var conversation = [];

const chatList   = document.getElementById('chatList');
const search     = document.querySelector('input[name="userSearch"]');
const messagesEl = document.getElementById('messages');
const composer   = document.getElementById('composer');
const messageInp = document.getElementById('messageInput');
const activeName = document.getElementById('activeName');

// Fetch users and populate chat list
fetch('/api/users')
    .then(response => response.json())
    .then(users => {
        users.forEach(u => {
            const div = document.createElement('div');
            div.className = 'chat-item'; 
            div.id = u;
            div.textContent = u;
            chatList.appendChild(div);
        });
    })
    .catch(error => console.error('Error fetching users:', error));


// Filter list by username
search.addEventListener('input', function () {
    const q = this.value.toLowerCase().trim();
    Array.from(chatList.children).forEach(ci => {
    const name = (ci.id || '').toLowerCase();
    ci.style.display = name.includes(q) ? '' : 'none';
    });
});

// Click to switch chats
chatList.addEventListener('click', (e) => {
    const row = e.target.closest('.chat-item');
    if (!row) return;
    setActive(row.id);
});

function setActive(name) {
    currentConversation = name;
    activeName.textContent = name;
    Array.from(chatList.children).forEach(ci => ci.classList.toggle('active', ci.dataset.username === name));
    loadMessages(name, true); // <-- force autoscroll on chat switch
}


function loadMessages(name, forceScroll = false) {
    fetch('/api/messages?chat=' + name)
        .then(response => response.json())
        .then(async messages => {
            const decryptedMessages = [];
            for (const msg of messages) {
                var { user, recipient, message, timestamp, iv, key1, key2 } = msg;
                const fromMe = user === sessionStorage.getItem('username');
                const toMe = recipient === sessionStorage.getItem('username');
                let aesKeyEncrypted;
                if (fromMe) {
                    aesKeyEncrypted = key1;
                } else if (toMe) {
                    aesKeyEncrypted = key2;
                } else {
                    continue; // skip messages not for this user
                }

                // Import private key
                async function importRsaPrivateKey(base64) {
                    const binaryDer = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
                    return await window.crypto.subtle.importKey(
                        'pkcs8',
                        binaryDer.buffer,
                        { name: 'RSA-OAEP', hash: 'SHA-256' },
                        false,
                        ['decrypt']
                    );
                }

                const myPrivateKeyBase64 = sessionStorage.getItem('privateKey');
                const myPrivateKey = await importRsaPrivateKey(myPrivateKeyBase64);

                // Decode base64 AES key and IV
                const encryptedAesKeyBuf = Uint8Array.from(atob(aesKeyEncrypted), c => c.charCodeAt(0)).buffer;
                const ivBuf = Uint8Array.from(atob(iv), c => c.charCodeAt(0));
                const ciphertextBuf = Uint8Array.from(atob(message), c => c.charCodeAt(0)).buffer;

                // Decrypt AES key
                const rawAesKey = await window.crypto.subtle.decrypt(
                    { name: 'RSA-OAEP' },
                    myPrivateKey,
                    encryptedAesKeyBuf
                );

                // Import AES key
                const aesKey = await window.crypto.subtle.importKey(
                    'raw',
                    rawAesKey,
                    { name: 'AES-GCM' },
                    false,
                    ['decrypt']
                );

                // Decrypt message
                const decryptedBuf = await window.crypto.subtle.decrypt(
                    { name: 'AES-GCM', iv: ivBuf },
                    aesKey,
                    ciphertextBuf
                );
                const decoder = new TextDecoder();
                const plaintext = decoder.decode(decryptedBuf);
                decryptedMessages.push({
                    from: msg.user,
                    text: plaintext,
                    timestamp: msg.timestamp
                });
            }

            // Check if there's a new message
            const latestTimestamp = decryptedMessages.length
                ? decryptedMessages[decryptedMessages.length - 1].timestamp
                : 0;
            const hasNewMessage = latestTimestamp > lastMessageTimestamp;

            // Update conversation cache and last timestamp
            conversation = decryptedMessages;
            lastMessageTimestamp = latestTimestamp;

            // Display messages
            messagesEl.innerHTML = '';
            for (const msg of decryptedMessages) {
                const div = document.createElement('div');
                div.className = msg.from === sessionStorage.getItem('username') ? 'message-sent' : 'message-received';
                div.textContent = msg.text;
                messagesEl.appendChild(div);
            }

            // Autoscroll if forced or if a new message arrived
            if (forceScroll || hasNewMessage) {
                messagesEl.scrollTop = messagesEl.scrollHeight;
            }
        })
        .catch(error => {
            console.error('Error fetching messages:', error);
            messagesEl.innerHTML = 'Failed to load messages.';
        });
}


// Send a message
composer.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = messageInp.value.trim();
    if (!text || !currentConversation) return;

    // Helper: Import base64 public key to CryptoKey
    async function importRsaPublicKey(base64) {
        // Clean up any whitespace/newlines
        base64 = base64.replace(/[\r\n\s]/g, '');
        if (!base64) throw new Error('Public key is empty!');
        try {
            const binaryDer = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
            return await window.crypto.subtle.importKey(
                'spki',
                binaryDer.buffer,
                { name: 'RSA-OAEP', hash: 'SHA-256' },
                false,
                ['encrypt']
            );
        } catch (e) {
            console.error('Failed to decode public key:', base64);
            throw e;
        }
    }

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
        new TextEncoder().encode(text)
    );

    // 3. Import your public key and recipient's public key
    const myPublicKeyBase64 = sessionStorage.getItem('publicKey');
    const recipientPublicKeyBase64 = await fetch(`/api/userkey?name=${currentConversation}`).then(res => res.text());
    const myPublicKey = await importRsaPublicKey(myPublicKeyBase64);
    const recipientPublicKey = await importRsaPublicKey(recipientPublicKeyBase64);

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
        user: sessionStorage.getItem('username'),
        recipient: currentConversation,
        message: btoa(String.fromCharCode(...new Uint8Array(ciphertext))),
        timestamp: Date.now(),
        iv: btoa(String.fromCharCode(...iv)),
        key1: btoa(String.fromCharCode(...new Uint8Array(aesKeyForMe))),
        key2: btoa(String.fromCharCode(...new Uint8Array(aesKeyForRecipient)))
    };

    // 7. Send to backend
    await fetch('/api/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    messageInp.value = '';
    messageInp.style.height = 'auto'; // Reset height after sending
    loadMessages(currentConversation, true); // Force autoscroll
});

// refresh messages
setInterval(() => {
    if (currentConversation) {
        loadMessages(currentConversation);
    }
}, 500);


messageInp.addEventListener('input', function() {
  this.style.height = 'auto';
  this.style.height = Math.min(this.scrollHeight, 100) + 'px'; // 100px = ~4 lines
});
messageInp.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        composer.requestSubmit(); // Triggers the form submit
    }
});