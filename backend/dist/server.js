"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const mongodb_1 = require("mongodb");
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const port = process.env.PORT || 3000;
app.use((0, cors_1.default)());
app.use(express_1.default.json());
let client = null;
// Middleware to check if database is connected
const checkConnection = (req, res, next) => {
    if (!client) {
        return res.status(401).json({ error: 'Not connected to MongoDB. Please login first.' });
    }
    next();
};
app.post('/api/login', async (req, res) => {
    const { uri } = req.body;
    if (!uri) {
        return res.status(400).json({ error: 'MongoDB URI is required' });
    }
    try {
        if (client) {
            await client.close();
        }
        client = new mongodb_1.MongoClient(uri);
        await client.connect();
        res.json({ message: 'Connected successfully' });
    }
    catch (error) {
        client = null;
        res.status(500).json({ error: 'Failed to connect: ' + error.message });
    }
});
app.post('/api/logout', async (req, res) => {
    if (client) {
        await client.close();
        client = null;
    }
    res.json({ message: 'Disconnected' });
});
app.get('/api/databases', checkConnection, async (req, res) => {
    try {
        const dbs = await client.db().admin().listDatabases();
        res.json(dbs.databases);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/databases/:dbName/collections', checkConnection, async (req, res) => {
    const dbName = req.params.dbName;
    try {
        const collections = await client.db(dbName).listCollections().toArray();
        res.json(collections);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.get('/api/databases/:dbName/collections/:collectionName/documents', checkConnection, async (req, res) => {
    const dbName = req.params.dbName;
    const collectionName = req.params.collectionName;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    try {
        const collection = client.db(dbName).collection(collectionName);
        const documents = await collection.find({})
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray();
        const total = await collection.countDocuments();
        res.json({ documents, total, page, limit });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/databases/:dbName/collections/:collectionName/documents', checkConnection, async (req, res) => {
    const dbName = req.params.dbName;
    const collectionName = req.params.collectionName;
    const doc = req.body;
    try {
        const result = await client.db(dbName).collection(collectionName).insertOne(doc);
        res.status(201).json(result);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.put('/api/databases/:dbName/collections/:collectionName/documents/:id', checkConnection, async (req, res) => {
    const dbName = req.params.dbName;
    const collectionName = req.params.collectionName;
    const id = req.params.id;
    const updateData = req.body;
    delete updateData._id;
    try {
        const result = await client.db(dbName).collection(collectionName).updateOne({ _id: new mongodb_1.ObjectId(id) }, { $set: updateData });
        res.json(result);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.delete('/api/databases/:dbName/collections/:collectionName/documents/:id', checkConnection, async (req, res) => {
    const dbName = req.params.dbName;
    const collectionName = req.params.collectionName;
    const id = req.params.id;
    try {
        const result = await client.db(dbName).collection(collectionName).deleteOne({
            _id: new mongodb_1.ObjectId(id)
        });
        res.json(result);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
