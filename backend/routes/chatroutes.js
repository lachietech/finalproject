import express from 'express';
import path from 'path';
import User from '../models/users.js';
import Message from '../models/message.js';
const router = express.Router();

function isAuthenticated(req, res, next) {
    if (req.session.logged_in) {
        next();
    } else {
        res.redirect('/login');
    }
}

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

router.get('/api/userkey', isAuthenticated, async (req, res) => {
    const recipientusername = req.query.name;
    try {
        const user = await User.findOne({ username: recipientusername });
        if (user === null) {
            return res.status(404).send('User not found');
        }
        res.send(user.publicKey);
    } catch (err) {
        console.log('Server error' + recipientusername);
    }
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

router.get('/api/messages', isAuthenticated, async (req, res) => {
    const recipientusername = req.query.chat;
    try {
        const username = req.session.username;
        if (!recipientusername) {
            return res.status(400).send('Missing chat parameter');
        }

        // Fetch messages between the two users
        const messages = await Message.find({
            $or: [
                { user: username, recipient: recipientusername },
                { user: recipientusername, recipient: username }
            ]
        }).sort({ timestamp: 1 }); // Sort by timestamp ascending
        
        res.json(messages);
    } catch (err) {
        console.error('Error fetching messages:', err);
        res.status(500).send('Server error');
    }
});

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