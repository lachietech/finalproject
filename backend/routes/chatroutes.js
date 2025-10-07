import express from 'express';
import path from 'path';
import User from '../models/users.js';
import bcrypt from 'bcrypt';
import { isAuthenticated } from '../controllers/auth.js';
import { decryptAES, encryptAES, decryptRSA, encryptRSA, generateKeyAES, vigenereEncrypt, vigenereDecrypt } from '../controllers/encryption.js';
const router = express.Router();

router.get('/app', isAuthenticated, (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/chat.html'));
});

router.get('/api/session-data', isAuthenticated, (req, res) => {
    res.json(
        {
            username: req.session.username, 
            publicKey: req.session.publicKey, 
            privateKey: req.session.privateKey
        }
    );
});

router.get('/api/userkey', isAuthenticated, (req, res) => {
    const recipientusername = req.query.name;
    User.findOne({ username: recipientusername }, (err, user) => {
        if (err || !user) {
            return res.status(404).send('User not found');
        }
        res.send(user.publicKey);
    });
});
router.post('/api/send-message', isAuthenticated, async (req, res) => {
    try {
        const { user, recipient, message, timestamp, iv, key1, key2 } = req.body;
        if (!user || !recipient || !message || !timestamp || !iv || !key1 || !key2) {
            return res.status(400).send('Missing fields');
        }

        // Save message to database
        const newMessage = new Message({ user, recipient, message, timestamp, iv, key1, key2 });
        await newMessage.save();
        res.status(200).send('Message sent');
    } catch (err) {
        console.error('Error saving message:', err);
        res.status(500).send('Server error');
    }
});
export default router;