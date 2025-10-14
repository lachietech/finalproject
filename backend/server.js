import express from "express";
import session from "express-session";
import dotenv from "dotenv";
import mongoose from "mongoose";
import mainroutes from "./routes/mainroutes.js";
import chatroutes from "./routes/chatroutes.js";
import path from "path";
import fs from 'fs';
import https from 'https';

// Load environment variables from .env file
dotenv.config();

const app = express();


// Middleware: parse incoming JSON requests
app.use(express.json());

// Middleware: serve static frontend files (HTML, CSS, JS) from /frontend
app.use(express.static(path.join(import.meta.dirname , "../frontend")));

// Middleware: parse URL-encoded data 
app.use(express.urlencoded({ extended: true }));

// Session middleware for user login sessions
// Stores session data server-side and sets a cookie in the browser
app.use(session({
    secret: process.env.SECRET_KEY, // secret for signing session ID cookies
    resave: false,                  // don’t save unchanged sessions
    saveUninitialized: true,        // save new sessions even if not modified
    cookie: { secure: false }       // set to true if using HTTPS
}));

// Server configuration
const PORT = 5000; 
const MONGO_URI = process.env.MONGO_URI;

// Connect to MongoDB
mongoose
    .connect(MONGO_URI)
    .then(() => console.log("MongoDB connected"))
    .catch((err) => console.log(err));

// Register route modules
app.use("/", mainroutes); // authentication, register, login, etc.
app.use("/", chatroutes); // chat messaging endpoints icluding api

/**
 * GET /
 * Serve the homepage (index.html).
 * Note: This duplicates the mainroutes "/" handler, but ensures index is served.
 */
app.get('/', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/index.html'));
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
try {
    const key  = fs.readFileSync('../certs/pi-key.pem');
    const cert = fs.readFileSync('../certs/pi-cert.pem');
    https.createServer({key: key, cert: cert}, app).listen(6000, () => {
        console.log(`HTTPS Server running on https://localhost`);
    });
} catch (error) {
    console.log("Failed to start HTTPS server:", error);
}