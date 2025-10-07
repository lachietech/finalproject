import mongoose from 'mongoose';
import { isValidElement } from 'react';

const messageSchema = new mongoose.Schema({
    user: { type: String, required: true },
    recipient: { type: String, required: true },
    message: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    iv: { type: String, required: true },
    key1: { type: String, required: true },
    key2: { type: String, required: true }});

const Message = mongoose.model('Message', messageSchema);
export default Message;