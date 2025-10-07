import express from "express";
import session from "express-session";
import dotenv from "dotenv";
import mongoose from "mongoose";
import mainroutes from "./routes/mainroutes.js";
import chatroutes from "./routes/chatroutes.js";
import path from "path";
dotenv.config();

const app = express();
app.use(express.json());
app.use(express.static(path.join(import.meta.dirname , "../frontend")))
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: process.env.SECRET_KEY,
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false } // true if HTTPS
}));

const PORT = process.env.PORT || 5000; 
const MONGO_URI = process.env.MONGO_URI;

mongoose
    .connect(MONGO_URI)
    .then(() => console.log("MongoDB connected"))
    .catch((err) => console.log(err));


app.use("/", mainroutes)
app.use("/", chatroutes)

app.get('/', (req, res) => {
    res.sendFile(path.join(import.meta.dirname, '../../frontend/index.html'));
});

app.listen(PORT, (req, res) => {
    console.log("API is running...");
});
