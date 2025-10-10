import express from 'express';
import path from 'path';
import User from '../models/users.js';
import Message from '../models/message.js';

const router = express.Router();

/**
 * Middleware: Check if a user is authenticated via session.
 * If not logged in, redirect them to the login page.
 */
function isAuthenticated(req, res, next) {
    if (req.session.logged_in) {
        next(); // proceed to the next middleware/route handler
    } else {
        res.redirect('/login'); // send them back to login
    }
}

/**
 * GET /app
 * Serve the main chat application page.
 * User must be authenticated.
 */
router.get('/app', isAuthenticated, (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/chat.html'));
});

/**
 * GET /api/session-data
 * Returns the current session’s user details:
 * - username
 * - publicKey
 * - privateKey
 * These are pulled from the session object after login.
 */
router.get('/api/session-data', isAuthenticated, (req, res) => {
    res.json({
        username: req.session.username, 
        publicKey: req.session.publicKey, 
        privateKey: req.session.privateKey
    });
});

/**
 * GET /api/userkey?name=<username>
 * Lookup and return the public key of another user by username.
 * Used when encrypting messages for a recipient.
 */
router.get('/api/userkey', isAuthenticated, async (req, res) => {
    const recipientusername = req.query.name;
    try {
        const user = await User.findOne({ username: recipientusername });
        if (user === null) {
            return res.status(404).send('User not found');
        }
        res.send(user.publicKey);
    } catch (err) {
        console.log('Server error while fetching key for ' + recipientusername);
        res.status(500).send('Server error');
    }
});

/**
 * POST /api/send-message
 * Saves an encrypted message to the database.
 * Expects body fields: user, recipient, message, timestamp, iv, key1, key2.
 */
router.post('/api/send-message', isAuthenticated, async (req, res) => {
    try {
        const { user, recipient, message, timestamp, iv, key1, key2 } = req.body;

        // Validate required fields
        if (!user || !recipient || !message || !timestamp || !iv || !key1 || !key2) {
            return res.status(400).send('Missing fields');
        }

        // Create and save the message document
        const newMessage = new Message({ user, recipient, message, timestamp, iv, key1, key2 });
        await newMessage.save();

        res.status(200).send('Message sent');
    } catch (err) {
        console.error('Error saving message:', err);
        res.status(500).send('Server error');
    }
});

/**
 * GET /api/messages?chat=<username>
 * Fetch the full conversation between the logged-in user and another user.
 * Messages are sorted by timestamp in ascending order.
 */
router.get('/api/messages', isAuthenticated, async (req, res) => {
    const recipientusername = req.query.chat;
    try {
        const username = req.session.username;
        if (!recipientusername) {
            return res.status(400).send('Missing chat parameter');
        }

        // Query for messages where either:
        // - current user sent to recipient, OR
        // - recipient sent to current user
        const messages = await Message.find({
            $or: [
                { user: username, recipient: recipientusername },
                { user: recipientusername, recipient: username }
            ]
        }).sort({ timestamp: 1 }); // oldest → newest

        res.json(messages);
    } catch (err) {
        console.error('Error fetching messages:', err);
        res.status(500).send('Server error');
    }
});

/**
 * GET /api/users
 * Fetch all users except the currently logged-in one.
 * Only returns usernames (not sensitive fields).
 */
router.get('/api/users', isAuthenticated, async (req, res) => {
    try {
        const users = await User.find({ username: { $ne: req.session.username } }).select('username');
        res.json(users.map(u => u.username));
    } catch (err) {
        console.error('Error fetching users:', err);
        res.status(500).send('Server error');
    }
});

export default router;