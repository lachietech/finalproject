import express from 'express';
import path from 'path';
import User from '../models/users.js';
import bcrypt from 'bcrypt';
import { generateKeyPairRSA, vigenereEncrypt, vigenereDecrypt } from '../controllers/encryption.js';

const router = express.Router();

/**
 * GET /
 * Serve the main index page.
 */
router.get('/', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/index.html'));
});

/**
 * GET /login
 * Serve the login page.
 */
router.get('/login', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/login.html'));
});

/**
 * GET /register
 * Serve the registration page.
 */
router.get('/register', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/register.html'));
});

/**
 * POST /login
 * Handle user login:
 * - Verify username and password
 * - Decrypt and load user's private key
 * - Store user details in session
 */
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        // Ensure required fields are provided
        if (!username || !password) {
            return res.status(400).send('Username and password required');
        }

        // Lookup user in DB
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(401).send('User not found');
        }

        // Validate password with bcrypt
        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return res.status(401).send('Invalid password');
        }

        // Decrypt the stored private key using the password
        const privateKey = vigenereDecrypt(password, user.privateKey);

        // Store session details
        req.session.privateKey = privateKey;
        req.session.logged_in = true;
        req.session.username = username;
        req.session.publicKey = user.publicKey;

        // Redirect to chat app
        res.redirect('/app');
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).send('Server error');
    }
});

/**
 * POST /register
 * Handle new user registration:
 * - Validate passwords
 * - Check if username already exists
 * - Hash password with bcrypt
 * - Generate RSA key pair
 * - Encrypt private key with password (Vigenère cipher)
 * - Save new user in DB
 * - Store session details and log them in automatically
 */
router.post('/register', async (req, res) => {
    try {
        const { firstname, lastname, email, username, password, passwordconfirm } = req.body;

        // Ensure passwords match
        if (password !== passwordconfirm) {
            return res.status(400).send('Passwords do not match');
        }

        // Check if username is already taken
        const existing = await User.findOne({ username });
        if (existing) return res.status(400).send('Username already exists');

        // Hash password securely
        const hashedPassword = await bcrypt.hash(password, 10);

        // Generate RSA key pair
        const { publicKey, privateKey } = generateKeyPairRSA();

        // Store user in DB with encrypted private key
        const user = new User({
            firstname,
            lastname,
            email,
            username,
            password: hashedPassword,
            publicKey,
            privateKey: vigenereEncrypt(password, privateKey) // private key encrypted with password
        });
        await user.save();

        // Create user session (auto-login after registration)
        req.session.logged_in = true;
        req.session.username = username;
        req.session.privateKey = privateKey; // decrypted key available in session
        req.session.publicKey = publicKey;

        res.redirect('/app');
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).send('Server error');
    }
});

export default router;
