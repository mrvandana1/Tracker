const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const MONGO_URI = process.env.MONGO_URI ;

const DB_NAME = 'habitDB';

let db;

MongoClient.connect(MONGO_URI)
  .then(client => {
    db = client.db(DB_NAME);
    console.log('✅ Connected to MongoDB');
  })
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ── CATEGORIES ────────────────────────────────────────────────

// GET all categories
app.get('/api/categories', async (req, res) => {
  try {
    const cats = await db.collection('categories').find().sort({ order: 1 }).toArray();
    res.json(cats);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST create category
app.post('/api/categories', async (req, res) => {
  try {
    const { name, emoji, color } = req.body;
    const count = await db.collection('categories').countDocuments();
    const cat = { name, emoji: emoji || '📁', color: color || '#6ee7f7', order: count, createdAt: new Date() };
    const result = await db.collection('categories').insertOne(cat);
    res.json({ ...cat, _id: result.insertedId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT update category
app.put('/api/categories/:id', async (req, res) => {
  try {
    const { name, emoji, color } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (emoji !== undefined) update.emoji = emoji;
    if (color !== undefined) update.color = color;
    await db.collection('categories').updateOne({ _id: new ObjectId(req.params.id) }, { $set: update });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE category
app.delete('/api/categories/:id', async (req, res) => {
  try {
    await db.collection('categories').deleteOne({ _id: new ObjectId(req.params.id) });
    // Remove category from habits (set to null)
    await db.collection('habits').updateMany({ categoryId: req.params.id }, { $set: { categoryId: null } });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── HABITS ────────────────────────────────────────────────────

// GET all habits
app.get('/api/habits', async (req, res) => {
  try {
    const habits = await db.collection('habits').find().sort({ order: 1 }).toArray();
    res.json(habits);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST create habit
app.post('/api/habits', async (req, res) => {
  try {
    const { name, emoji, categoryId } = req.body;
    const count = await db.collection('habits').countDocuments();
    const habit = { name, emoji: emoji || '✅', categoryId: categoryId || null, order: count, completions: {}, createdAt: new Date() };
    const result = await db.collection('habits').insertOne(habit);
    res.json({ ...habit, _id: result.insertedId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT update habit
app.put('/api/habits/:id', async (req, res) => {
  try {
    const { name, emoji, order, categoryId } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (emoji !== undefined) update.emoji = emoji;
    if (order !== undefined) update.order = order;
    if (categoryId !== undefined) update.categoryId = categoryId;
    await db.collection('habits').updateOne({ _id: new ObjectId(req.params.id) }, { $set: update });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE habit
app.delete('/api/habits/:id', async (req, res) => {
  try {
    await db.collection('habits').deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST toggle completion
app.post('/api/habits/:id/toggle', async (req, res) => {
  try {
    const { date } = req.body;
    const habit = await db.collection('habits').findOne({ _id: new ObjectId(req.params.id) });
    if (!habit) return res.status(404).json({ error: 'Not found' });
    const key = `completions.${date.replace(/-/g, '_')}`;
    const wasComplete = habit.completions?.[date.replace(/-/g, '_')];
    await db.collection('habits').updateOne(
      { _id: new ObjectId(req.params.id) },
      wasComplete ? { $unset: { [key]: '' } } : { $set: { [key]: true } }
    );
    res.json({ completed: !wasComplete });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT reorder habits
app.put('/api/habits/reorder/bulk', async (req, res) => {
  try {
    const { order } = req.body;
    await Promise.all(order.map(item =>
      db.collection('habits').updateOne({ _id: new ObjectId(item.id) }, { $set: { order: item.order } })
    ));
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Habit Tracker running at http://localhost:${PORT}`));