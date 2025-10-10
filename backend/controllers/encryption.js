import crypto from "crypto";

export function generateKeyPairRSA() {
    // Generate RSA key pair
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: {
            type: 'spki',
            format: 'der',
        },
        privateKeyEncoding: {
            type: 'pkcs8',
            format: 'der',
        },
    });
    var cleankey1 = publicKey.toString('base64');
    var cleankey2 = privateKey.toString('base64');
    console.log("Public Key (Base64):", cleankey1);
    console.log("Private Key (Base64):", cleankey2);
    return { publicKey: cleankey1, privateKey: cleankey2 };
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
