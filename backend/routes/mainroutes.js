import express from 'express';
import path from 'path';
import User from '../models/users.js';
import bcrypt from 'bcrypt';
import {generateKeyPairRSA, vigenereEncrypt, vigenereDecrypt} from '../controllers/encryption.js';
const router = express.Router();

router.get('/', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/index.html'));
});

router.get('/login', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/login.html'));
});


router.get('/register', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/register.html'));
});

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).send('Username and password required');
        }

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(401).send('User not found');
        }

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return res.status(401).send('Invalid password');
        }
        const privateKey = vigenereDecrypt(password, user.privateKey);
        req.session.privateKey = privateKey;
        req.session.logged_in = true;
        req.session.username = username;
        req.session.publicKey = user.publicKey;
        res.redirect('/app');
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).send('Server error');
    }
});

router.post('/register', async (req, res) => {
    try {
        const { firstname, lastname, email, username, password, passwordconfirm } = req.body;

        if (password !== passwordconfirm) {
            return res.status(400).send('Passwords do not match');
        }

        const existing = await User.findOne({ username });
        if (existing) return res.status(400).send('Username already exists');

        const hashedPassword = await bcrypt.hash(password, 10);
        const { publicKey, privateKey } = generateKeyPairRSA();
        const user = new User({ firstname, lastname, email, username, password: hashedPassword, publicKey, privateKey: vigenereEncrypt(password, privateKey) });
        await user.save();

        req.session.logged_in = true;
        req.session.username = username;
        req.session.privateKey = privateKey;
        req.session.publicKey = publicKey;

        res.redirect('/app');
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).send('Server error');
    }
});

export default router;