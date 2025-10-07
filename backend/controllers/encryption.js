import crypto from "crypto";

export function generateKeyAES() {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    return {
        key: key.toString("hex"), // return the key and initialisation vector
        iv: iv.toString("hex"),
    };
}

export function generateKeyPairRSA() {
    // Generate RSA key pair
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: {
            type: 'pkcs1',
            format: 'pem',
        },
        privateKeyEncoding: {
            type: 'pkcs1',
            format: 'pem',
        },
    });
    return { publicKey, privateKey };
}

export function encryptRSA(publicKey, message) {
    // Encrypt with RSA public key
    return crypto.publicEncrypt(publicKey, Buffer.from(message)).toString('base64');
}

export function decryptRSA(privateKey, encrypted) {
    // Decrypt with RSA private key
    return crypto.privateDecrypt(privateKey, Buffer.from(encrypted, 'base64')).toString();
}

export function encryptAES(key, iv, message) {
    // Encrypt with AES key and IV
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key, 'hex'), Buffer.from(iv, 'hex'));
    let encrypted = cipher.update(message, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    return encrypted;
}

export function decryptAES(key, iv, encrypted) {
    // Decrypt with AES key and IV
    const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key, 'hex'), Buffer.from(iv, 'hex'));
    let decrypted = decipher.update(encrypted, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}

// Vigenère cipher encryption
export function vigenereEncrypt(key, plaintext) {
    let ciphertext = '';
    for (let i = 0; i < plaintext.length; i++) {
        const P = plaintext.charCodeAt(i);
        const k = key.charCodeAt(i % key.length);
        const C = (P + k) % 256;
        ciphertext += String.fromCharCode(C);
    }
    return ciphertext;
}

// Vigenère cipher decryption
export function vigenereDecrypt(key, ciphertext) {
    let plaintext = '';
    for (let i = 0; i < ciphertext.length; i++) {
        const C = ciphertext.charCodeAt(i);
        const k = key.charCodeAt(i % key.length);
        // Add 256 before mod to avoid negative values
        const P = (C - k + 256) % 256;
        plaintext += String.fromCharCode(P);
    }
    return plaintext;
}
