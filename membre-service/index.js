const express = require('express');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json());

const client = new MongoClient('mongodb://mongodb:27017');

let collection;

// connection
async function connect() {
    await client.connect();
    const db = client.db('bibliotheque_membres');
    collection = db.collection('membres');
    console.log('MongoDB connecté');
}
connect();


// GET all members
app.get('/membres', async (req, res) => {
    const data = await collection.find().toArray();
    res.json(data);
});


// ADD member
app.post('/membres', async (req, res) => {

    const exist = await collection.findOne({ email: req.body.email });
    if (exist) return res.status(400).json({ message: "Email déjà utilisé" });

    const last = await collection.find().sort({ id: -1 }).toArray();
    const newId = last.length ? last[0].id + 1 : 1;

    const membre = {
        id: newId,
        nom: req.body.nom,
        email: req.body.email,
        actif: true
    };

    await collection.insertOne(membre);
    res.status(201).json(membre);
});


// GET by id
app.get('/membres/:id', async (req, res) => {
    const m = await collection.findOne({ id: parseInt(req.params.id) });
    if (!m) return res.status(404).json({ message: "Not found" });
    res.json(m);
});


// DELETE
app.delete('/membres/:id', async (req, res) => {
    await collection.deleteOne({ id: parseInt(req.params.id) });
    res.json({ message: "deleted" });
});


app.listen(3002, () => {
    console.log("Membre service running on port 3002");
});