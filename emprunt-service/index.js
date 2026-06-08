const express = require('express');
const axios = require('axios');
const { MongoClient } = require('mongodb');

const app = express();
app.use(express.json());

const LIVRE_SERVICE = 'http://livre-service:3001';
const MEMBRE_SERVICE = 'http://membre-service:3002';

const client = new MongoClient('mongodb://mongodb:27017');

let collection;

// اتصال MongoDB
async function connecter() {
    await client.connect();
    const db = client.db('bibliotheque_emprunts');
    collection = db.collection('emprunts');
    console.log('MongoDB connecté (emprunt-service)');
}

connecter();

// GET all emprunts
app.get('/emprunts', async (req, res) => {
    const data = await collection.find().toArray();
    res.json(data);
});

// GET emprunts en cours
app.get('/emprunts/en-cours', async (req, res) => {
    const data = await collection.find({ retourne: false }).toArray();
    res.json(data);
});

// GET emprunts by membre
app.get('/emprunts/membre/:idMembre', async (req, res) => {
    const idMembre = parseInt(req.params.idMembre);
    const data = await collection.find({ idMembre }).toArray();
    res.json(data);
});

// CREATE emprunt (LOGIQUE MICRO-SERVICES)
app.post('/emprunts', async (req, res) => {
    try {
        const { idMembre, idLivre } = req.body;

        // 1. check membre
        const membreRes = await axios.get(`${MEMBRE_SERVICE}/membres/${idMembre}`);
        const membre = membreRes.data;

        if (!membre.actif) {
            return res.status(400).json({ message: "Membre inactif" });
        }

        // 2. check livre
        const livreRes = await axios.get(`${LIVRE_SERVICE}/livres/${idLivre}`);
        const livre = livreRes.data;

        if (!livre.disponible) {
            return res.status(400).json({ message: "Livre non disponible" });
        }

        // 3. generate id
        const last = await collection.find().sort({ id: -1 }).limit(1).toArray();
        const newId = last.length ? last[0].id + 1 : 1;

        const emprunt = {
            id: newId,
            idMembre,
            idLivre,
            nomMembre: membre.nom,
            titreLivre: livre.titre,
            dateEmprunt: new Date().toISOString(),
            dateRetour: null,
            retourne: false
        };

        await collection.insertOne(emprunt);

        // 4. update livre (non disponible)
        await axios.patch(`${LIVRE_SERVICE}/livres/${idLivre}/disponibilite`, {
            disponible: false
        });

        res.status(201).json(emprunt);

    } catch (error) {
        res.status(500).json({
            message: "Erreur emprunt-service",
            error: error.message
        });
    }
});

// RETOUR livre
app.patch('/emprunts/:id/retour', async (req, res) => {
    try {
        const id = parseInt(req.params.id);

        const emprunt = await collection.findOne({ id });

        if (!emprunt) {
            return res.status(404).json({ message: "Emprunt introuvable" });
        }

        if (emprunt.retourne) {
            return res.status(400).json({ message: "Déjà retourné" });
        }

        await collection.updateOne(
            { id },
            {
                $set: {
                    retourne: true,
                    dateRetour: new Date().toISOString()
                }
            }
        );

        // remettre livre disponible
        await axios.patch(`${LIVRE_SERVICE}/livres/${emprunt.idLivre}/disponibilite`, {
            disponible: true
        });

        const updated = await collection.findOne({ id });

        res.json(updated);

    } catch (error) {
        res.status(500).json({
            message: "Erreur retour",
            error: error.message
        });
    }
});

// DELETE emprunt
app.delete('/emprunts/:id', async (req, res) => {
    const id = parseInt(req.params.id);

    const exist = await collection.findOne({ id });

    if (!exist) {
        return res.status(404).json({ message: "Introuvable" });
    }

    await collection.deleteOne({ id });

    res.json({ message: "Emprunt supprimé" });
});

app.listen(3003, () => {
    console.log('Emprunt Service lancé sur le port 3003');
});