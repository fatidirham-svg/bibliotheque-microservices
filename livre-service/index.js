const express = require('express');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json());

const client = new MongoClient('mongodb://mongodb:27017');

let collection;

async function connecter() {
    await client.connect();

    const db = client.db('bibliotheque_livres');
    collection = db.collection('livres');

    console.log('MongoDB connecté');
}

connecter().catch(console.error);


// GET tous les livres
app.get('/livres', async (req, res) => {
    const livres = await collection.find().toArray();
    res.json(livres);
});


// GET livres disponibles
app.get('/livres/disponibles', async (req, res) => {
    const livres = await collection.find({
        disponible: true
    }).toArray();

    res.json(livres);
});


// GET livre par id
app.get('/livres/:id', async (req, res) => {

    const id = parseInt(req.params.id);

    const livre = await collection.findOne({ id });

    if (!livre) {
        return res.status(404).json({
            message: 'Livre introuvable'
        });
    }

    res.json(livre);
});


// POST ajouter livre
app.post('/livres', async (req, res) => {

    const dernierLivre = await collection
        .find()
        .sort({ id: -1 })
        .limit(1)
        .toArray();

    const newId =
        dernierLivre.length > 0
            ? dernierLivre[0].id + 1
            : 1;

    const livre = {
        id: newId,
        titre: req.body.titre,
        auteur: req.body.auteur,
        isbn: req.body.isbn,
        disponible: true
    };

    await collection.insertOne(livre);

    res.status(201).json(livre);
});


// PUT modifier complètement
app.put('/livres/:id', async (req, res) => {

    const id = parseInt(req.params.id);

    const existe = await collection.findOne({ id });

    if (!existe) {
        return res.status(404).json({
            message: 'Livre introuvable'
        });
    }

    const livre = {
        id,
        titre: req.body.titre,
        auteur: req.body.auteur,
        isbn: req.body.isbn,
        disponible: req.body.disponible
    };

    await collection.replaceOne(
        { id },
        livre
    );

    res.json(livre);
});


// PATCH disponibilité
app.patch('/livres/:id/disponibilite', async (req, res) => {

    const id = parseInt(req.params.id);

    const existe = await collection.findOne({ id });

    if (!existe) {
        return res.status(404).json({
            message: 'Livre introuvable'
        });
    }

    await collection.updateOne(
        { id },
        {
            $set: {
                disponible: req.body.disponible
            }
        }
    );

    const livre = await collection.findOne({ id });

    res.json(livre);
});


// DELETE
app.delete('/livres/:id', async (req, res) => {

    const id = parseInt(req.params.id);

    const existe = await collection.findOne({ id });

    if (!existe) {
        return res.status(404).json({
            message: 'Livre introuvable'
        });
    }

    await collection.deleteOne({ id });

    res.json({
        message: 'Livre supprimé'
    });
});


app.listen(3001, () => {
    console.log('Livre Service lancé sur le port 3001');
});