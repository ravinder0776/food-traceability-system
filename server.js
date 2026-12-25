require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcrypt');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const qr = require('qrcode');
const Tesseract = require('tesseract.js');

const app = express();
const port = process.env.PORT || 3000;

// Ensure upload directory exists
const uploadDir = path.join(__dirname, 'static', 'image');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Middleware
const isProduction = process.env.NODE_ENV === 'production';
const corsOptions = {
  origin: (origin, callback) => {
    const allowedInProd = ['https://your-frontend-app-url.onrender.com']; // Replace with your frontend URL
    // Allow requests with no origin (like mobile apps or curl requests)
    // and all origins in development
    if (!origin || !isProduction) {
      return callback(null, true);
    }
    if (allowedInProd.indexOf(origin) !== -1) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
};
app.use(cors(corsOptions));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'a-default-secret-for-development',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: isProduction } // Use secure cookies in production. Set to true in production with HTTPS
}));

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, 'static', 'image'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage: storage });
// Add product
const uploadFields = upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'certificate', maxCount: 1 }
]);

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/freshness_tracker').then(async () => {
  console.log('Connected to MongoDB.');
  await cleanupOrphanedFiles();
}).catch((err) => {
  console.error('MongoDB connection failed:', err);
  process.exit(1);
});

// Define schemas
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  type: { type: String, required: true },
  created_at: { type: Date, default: Date.now }
});

const productSchema = new mongoose.Schema({
  producer_username: { type: String, required: true },
  producer_name: { type: String },
  name: { type: String, required: true },
  production_date: { type: Date, required: true },
  expiry_date: { type: Date },
  freshness_days: { type: Number },
  village: { type: String, required: true },
  mandal: { type: String, required: true },
  district: { type: String, required: true },
  state: { type: String, required: true },
  image: { type: String },
  certificate: { type: String },
  delivered: { type: Boolean, default: false },
  deletedByProducer: { type: Boolean, default: false },
  deletedByVendor: { type: Boolean, default: false },
  created_at: { type: Date, default: Date.now }
});

const blockchainSchema = new mongoose.Schema({
  chain: { type: Array, required: true },
  pendingTransactions: { type: Array, default: [] }
});

const User = mongoose.model('User', userSchema);
const Product = mongoose.model('Product', productSchema);
const BlockchainModel = mongoose.model('Blockchain', blockchainSchema);

// Blockchain classes
class Block {
  constructor(index, timestamp, transactions, previousHash = '') {
    this.index = index;
    this.timestamp = timestamp;
    this.transactions = transactions;
    this.previousHash = previousHash;
    this.hash = this.calculateHash();
    this.nonce = 0;
  }

  calculateHash() {
    return crypto.createHash('sha256').update(this.index + this.previousHash + this.timestamp + JSON.stringify(this.transactions) + this.nonce).digest('hex');
  }

  mineBlock(difficulty) {
    while (this.hash.substring(0, difficulty) !== Array(difficulty + 1).join('0')) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
    console.log('Block mined: ' + this.hash);
  }
}

class Blockchain {
  constructor() {
    this.chain = [this.createGenesisBlock()];
    this.difficulty = 2; // Low difficulty for demo
    this.pendingTransactions = [];
  }

  createGenesisBlock() {
    return new Block(0, Date.now(), [], '0');
  }

  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  minePendingTransactions() {
    const block = new Block(this.chain.length, Date.now(), this.pendingTransactions, this.getLatestBlock().hash);
    block.mineBlock(this.difficulty);
    this.chain.push(block);
    this.pendingTransactions = [];
  }

  addTransaction(transaction) {
    this.pendingTransactions.push(transaction);
  }

  isChainValid() {
    for (let i = 1; i < this.chain.length; i++) {
      const currentBlock = this.chain[i];
      const previousBlock = this.chain[i - 1];

      if (currentBlock.hash !== currentBlock.calculateHash()) {
        return false;
      }

      if (currentBlock.previousHash !== previousBlock.hash) {
        return false;
      }
    }
    return true;
  }

  getProductHistory(productId) {
    const history = [];
    for (const block of this.chain) {
      for (const tx of block.transactions) {
        if (tx.productId == productId) {
          history.push({
            type: tx.type,
            timestamp: tx.timestamp || block.timestamp || Date.now(),
            details: tx
          });
        }
      }
    }
    return history;
  }
}

// Initialize blockchain
let blockchain = new Blockchain();

// Cleanup orphaned files on startup
async function cleanupOrphanedFiles() {
    console.log('Running cleanup of orphaned files...');
    try {
        const allProducts = await Product.find({});
        const validFiles = new Set();

        for (const product of allProducts) {
            if (product.image && product.image !== 'No image') {
                validFiles.add(product.image);
            }
            if (product.certificate && product.certificate !== 'No certificate') {
                validFiles.add(product.certificate);
            }
            validFiles.add(`qr-${product._id.toString()}.png`);
        }

        const filesInDir = fs.readdirSync(uploadDir);
        let deletedCount = 0;
        for (const file of filesInDir) {
            if (!validFiles.has(file)) {
                const filePath = path.join(uploadDir, file);
                fs.unlinkSync(filePath);
                deletedCount++;
            }
        }
        console.log(`Cleanup complete. Deleted ${deletedCount} orphaned files.`);
    } catch (error) {
        console.error('Error during file cleanup:', error);
    }
}

// Load blockchain from MongoDB
async function loadBlockchain() {
  try {
    const blockchainDoc = await BlockchainModel.findOne();
    if (blockchainDoc) {
      blockchain.chain = blockchainDoc.chain.map(block => {
        const b = Object.assign(new Block(), block);
        if (b.timestamp === 0) b.timestamp = Date.now();
        return b;
      });
      // Fix genesis block if it has string transactions
      if (blockchain.chain[0] && typeof blockchain.chain[0].transactions === 'string') {
        blockchain.chain[0].transactions = [];
      }
      blockchain.pendingTransactions = blockchainDoc.pendingTransactions || [];
    } else {
      // Create initial blockchain document
      const newBlockchainDoc = new BlockchainModel({
        chain: blockchain.chain,
        pendingTransactions: blockchain.pendingTransactions
      });
      await newBlockchainDoc.save();
    }
  } catch (err) {
    console.error('Error loading blockchain data:', err);
  }
}

// Save blockchain to MongoDB
async function saveBlockchain() {
  try {
    await BlockchainModel.findOneAndUpdate(
      {},
      {
        chain: blockchain.chain,
        pendingTransactions: blockchain.pendingTransactions
      },
      { upsert: true }
    );
  } catch (err) {
    console.error('Error saving blockchain data:', err);
  }
}

// Load blockchain on startup
loadBlockchain();

// Register user
app.post('/api/register', async (req, res) => {
  const { username, password, type } = req.body;
  const trimmedUsername = username.trim();
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({ username: trimmedUsername, password: hashedPassword, type });
    await newUser.save();
    res.json({ message: 'Registration successful' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Login user
app.post('/api/login', async (req, res) => {
  const { username, password, type } = req.body;
  try {
    if (type === 'vendor') {
      // For vendors, check if username is in transfers, no password needed
      let hasTransfers = false;
      console.log(`Checking login for vendor: ${username}`);
      for (const block of blockchain.chain) {
        for (const tx of block.transactions) {
          if (tx.type === 'transfer' && tx.toUser === username) {
            hasTransfers = true;
            break;
          }
        }
        if (hasTransfers) break;
      }
      if (!hasTransfers) {
        console.log(`Login denied for vendor ${username}: No transfers found.`);
        return res.status(401).json({ error: 'Access denied. No products have been transferred to this vendor.' });
      }
      req.session.user = { username, type: 'vendor' };
      res.json({ message: 'Login successful', user: req.session.user });
    } else {
      // Normal login for producers and customers
      const user = await User.findOne({ username });
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      req.session.user = { username: user.username, type: user.type };
      res.json({ message: 'Login successful', user: req.session.user });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logout successful' });
});

// Get current user
app.get('/api/me', (req, res) => {
  if (req.session.user) {
    res.json({ user: req.session.user });
  } else {
    res.status(401).json({ error: 'Not logged in' });
  }
});

// Update current user
app.put('/api/me', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  const { username, oldPassword, password, type } = req.body;
  try {
    // If changing password, verify old password
    if (password) {
      if (!oldPassword) {
        return res.status(400).json({ error: 'Old password is required to change password' });
      }
      const user = await User.findOne({ username: req.session.user.username });
      if (!user || !(await bcrypt.compare(oldPassword, user.password))) {
        return res.status(401).json({ error: 'Incorrect old password' });
      }
    }

    const updateData = {};
    if (username) updateData.username = username;
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }
    if (type) updateData.type = type;

    const updatedUser = await User.findOneAndUpdate(
      { username: req.session.user.username },
      updateData,
      { new: true }
    );
    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    // If username changed, update all products' producer_username
    if (username && username !== req.session.user.username) {
      await Product.updateMany({ producer_username: req.session.user.username }, { producer_username: username });
    }
    req.session.user = { username: updatedUser.username, type: updatedUser.type };
    res.json({ message: 'Profile updated successfully', user: req.session.user });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add product
app.post('/api/products', uploadFields, async (req, res) => {
  if (!req.session.user || !['farmer', 'manufacturer'].includes(req.session.user.type)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const name = req.body.name || '';
  const producerName = req.body.producerName || '';
  const productionDate = req.body.productionDate || '';
  const expiryDate = req.body.expiryDate || '';
  const freshnessDays = req.body.freshnessDays || '';
  const village = req.body.village || '';
  const mandal = req.body.mandal || '';
  const district = req.body.district || '';
  const state = req.body.state || '';
  if (!name || !productionDate || !village || !mandal || !district || !state) {
    return res.status(400).json({ error: 'Name, production date, and location fields are required' });
  }
  if (req.session.user.type === 'farmer' && !freshnessDays) {
    return res.status(400).json({ error: 'Freshness days is required for farmers' });
  }
  if (req.session.user.type === 'manufacturer') {
    if (!expiryDate) {
      return res.status(400).json({ error: 'Expiry date is required for manufacturers' });
    }
    if (!req.files.certificate) {
      return res.status(400).json({ error: 'Certificate is required for manufacturers' });
    }

    // Verify Certificate using OCR
    try {
      const certificatePath = req.files.certificate[0].path;
      console.log(`Verifying certificate: ${certificatePath}`);
      const { data: { text } } = await Tesseract.recognize(certificatePath, 'eng');
      const upperText = text.toUpperCase();
      
      // Keywords to look for in a valid certificate
      const validKeywords = ['CERTIFICATE', 'LICENSE', 'REGISTRATION', 'FSSAI', 'ISO', 'GOVERNMENT', 'AUTHORITY', 'MINISTRY', 'UDYAM'];
      const isVerified = validKeywords.some(keyword => upperText.includes(keyword));

      if (!isVerified) {
        // Cleanup uploaded files if verification fails
        if (fs.existsSync(certificatePath)) {
            fs.unlinkSync(certificatePath);
        }
        if (req.files.image && req.files.image[0] && fs.existsSync(req.files.image[0].path)) {
            fs.unlinkSync(req.files.image[0].path);
        }
        return res.status(400).json({ error: 'Certificate verification failed. Please upload a valid certificate document.' });
      }
    } catch (error) {
      console.error('Certificate verification error:', error);
      // Cleanup uploaded files on error
      if (req.files.certificate && req.files.certificate[0] && fs.existsSync(req.files.certificate[0].path)) fs.unlinkSync(req.files.certificate[0].path);
      if (req.files.image && req.files.image[0] && fs.existsSync(req.files.image[0].path)) fs.unlinkSync(req.files.image[0].path);
      return res.status(500).json({ error: 'Server error during certificate verification.' });
    }
  }
  const image = req.files.image ? req.files.image[0].filename : 'No image';
  const certificate = req.files.certificate ? req.files.certificate[0].filename : 'No certificate';
  try {
    const newProduct = new Product({
      producer_username: req.session.user.username,
      producer_name: producerName,
      name,
      production_date: new Date(productionDate),
      expiry_date: expiryDate ? new Date(expiryDate) : null,
      freshness_days: freshnessDays ? parseInt(freshnessDays) : null,
      village,
      mandal,
      district,
      state,
      image,
      certificate
    });
    const savedProduct = await newProduct.save();
    const productId = savedProduct._id.toString();
    // Add blockchain transaction
    blockchain.addTransaction({
      type: 'product_entry',
      productId,
      producer: req.session.user.username,
      timestamp: Date.now(),
      details: { name, producerName, productionDate, expiryDate, freshnessDays, village, mandal, district, state }
    });
    blockchain.minePendingTransactions();
    saveBlockchain();

    // Get full product data with history
    const product = await Product.findById(productId);
    const history = blockchain.getProductHistory(productId);
    const productData = {
      ...product.toObject(),
      blockchainHistory: history,
      productId
    };

    // Generate QR code with productId only for fast scanning
    const qrData = JSON.stringify({ productId });
    const qrFilename = `qr-${productId}.png`;
    const qrPath = path.join(__dirname, 'static', 'image', qrFilename);
    await qr.toFile(qrPath, qrData, { width: 300, errorCorrectionLevel: 'H' });

    res.json({ message: 'Product added successfully', productId, qrUrl: `/static/image/${qrFilename}` });
  } catch (error) {
    console.error('Add product error:', error);
    // Cleanup uploaded files on error
    if (req.files.image && req.files.image[0] && fs.existsSync(req.files.image[0].path)) {
        fs.unlinkSync(req.files.image[0].path);
    }
    if (req.files.certificate && req.files.certificate[0] && fs.existsSync(req.files.certificate[0].path)) {
        fs.unlinkSync(req.files.certificate[0].path);
    }
    res.status(500).json({ error: 'Server error' });
  }
});

// Get products for logged-in producer
app.get('/api/products', async (req, res) => {
  if (!req.session.user || !['farmer', 'manufacturer'].includes(req.session.user.type)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const userProducts = await Product.find({ 
      producer_username: req.session.user.username,
      deletedByProducer: { $ne: true }
    }).sort({ created_at: -1 });
    // Add blockchainHistory and qrUrl to each product, generate QR if not exists
    const productsWithHistory = await Promise.all(userProducts.map(async product => {
      const productId = product._id.toString();
      const history = blockchain.getProductHistory(productId);
      const qrFilename = `qr-${productId}.png`;
      const qrPath = path.join(__dirname, 'static', 'image', qrFilename);
      if (!fs.existsSync(qrPath)) {
        const qrData = JSON.stringify({ productId });
        await qr.toFile(qrPath, qrData, { width: 300, errorCorrectionLevel: 'H' });
      }
      return { ...product.toObject(), blockchainHistory: history, qrUrl: `/static/image/${qrFilename}` };
    }));
    res.json(productsWithHistory);
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update product
app.put('/api/products/:id', upload.fields([{ name: 'image', maxCount: 1 }, { name: 'certificate', maxCount: 1 }]), async (req, res) => {
  if (!req.session.user || !['farmer', 'manufacturer'].includes(req.session.user.type)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const productId = req.params.id;
  const { name, producerName, productionDate, expiryDate, freshnessDays, village, mandal, district, state } = req.body;
  try {
    // Find the product first to get old file names
    const product = await Product.findOne({ _id: productId, producer_username: req.session.user.username });
    if (!product) {
      // If product not found, delete any newly uploaded files to prevent orphans
      if (req.files.image) fs.unlinkSync(req.files.image[0].path);
      if (req.files.certificate) fs.unlinkSync(req.files.certificate[0].path);
      return res.status(404).json({ error: 'Product not found or you are not the owner.' });
    }

    const oldImage = product.image;
    const oldCertificate = product.certificate;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (producerName !== undefined) updateData.producer_name = producerName;
    if (productionDate !== undefined) updateData.production_date = new Date(productionDate);
    if (expiryDate !== undefined) updateData.expiry_date = expiryDate ? new Date(expiryDate) : null;
    if (freshnessDays !== undefined) updateData.freshness_days = freshnessDays ? parseInt(freshnessDays, 10) : null;
    if (village !== undefined) updateData.village = village;
    if (mandal !== undefined) updateData.mandal = mandal;
    if (district !== undefined) updateData.district = district;
    if (state !== undefined) updateData.state = state;
    if (req.files.image) updateData.image = req.files.image[0].filename;
    if (req.files.certificate) updateData.certificate = req.files.certificate[0].filename;

    if (Object.keys(updateData).length === 0 && !req.files.image && !req.files.certificate) {
      return res.json({ message: 'No changes made' });
    }

    await Product.updateOne(
      { _id: productId, producer_username: req.session.user.username },
      updateData
    );

    // Cleanup old files if they were replaced
    if (req.files.image && oldImage && oldImage !== 'No image') {
      const oldImagePath = path.join(uploadDir, oldImage);
      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath);
      }
    }
    if (req.files.certificate && oldCertificate && oldCertificate !== 'No certificate') {
      const oldCertPath = path.join(uploadDir, oldCertificate);
      if (fs.existsSync(oldCertPath)) {
        fs.unlinkSync(oldCertPath);
      }
    }
    res.json({ message: 'Product updated successfully' });
  } catch (error) {
    console.error('Update product error:', error);
    // Cleanup any newly uploaded files on error
    if (req.files.image && fs.existsSync(req.files.image[0].path)) fs.unlinkSync(req.files.image[0].path);
    if (req.files.certificate && fs.existsSync(req.files.certificate[0].path)) fs.unlinkSync(req.files.certificate[0].path);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get product by ID
app.get('/api/products/:id', async (req, res) => {
  try {
    // Add validation for the product ID format
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid Product ID format.' });
    }

    const product = await Product.findById(req.params.id);

    if (!product || product.deletedByProducer) {
      return res.status(404).json({ error: 'Product not found' });
    }

    let history = blockchain.getProductHistory(product._id.toString());

    
    // Filter transfer history based on the product's current state.
    const transferIndexes = [];
    history.forEach((item, index) => {
        if (item.type === 'transfer') {
            transferIndexes.push(index);
        }
    });

    if (transferIndexes.length > 0) {
        if (product.deletedByVendor) {
            // If a vendor "deleted" the product, it's off the market. Hide all transfers.
            history = history.filter(item => item.type !== 'transfer');
        } else {
            // Otherwise, the product is in circulation. Only show the most recent transfer
            // to avoid showing a confusing history of previous vendors.
            const lastTransferIndex = transferIndexes[transferIndexes.length - 1];
            history = history.filter((item, index) => item.type !== 'transfer' || index === lastTransferIndex);
        }
    }

    res.json({ ...product.toObject(), blockchainHistory: history });
  } catch (error) {
    console.error('Get product by ID error:', error);
    res.status(500).json({ error: 'An unexpected error occurred on the server.' });
  }
});

// Delete product
app.delete('/api/products/:id', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const productId = req.params.id;
  try {
    if (req.session.user.type === 'vendor') {
      const history = blockchain.getProductHistory(productId);
      const transfers = history.filter(h => h.type === 'transfer');
      if (transfers.length > 0) {
        const latestTransfer = transfers[transfers.length - 1];
        if (latestTransfer.details.toUser === req.session.user.username) {
          const product = await Product.findById(productId);
          if (!product) {
            return res.status(404).json({ error: 'Product not found' });
          }
          product.deletedByVendor = true;
          await product.save();
          return res.json({ message: 'Product deleted successfully' });
        }
      }
      return res.status(403).json({ error: 'You are not authorized to delete this product' });
    }

    if (!['farmer', 'manufacturer'].includes(req.session.user.type)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const product = await Product.findOneAndDelete({ _id: productId, producer_username: req.session.user.username });

    if (!product) {
      return res.status(404).json({ error: 'Product not found or you are not the owner.' });
    }

    // Delete associated files
    try {
      if (product.image && product.image !== 'No image') {
          const imagePath = path.join(uploadDir, product.image);
          if (fs.existsSync(imagePath)) {
              fs.unlinkSync(imagePath);
          }
      }
      if (product.certificate && product.certificate !== 'No certificate') {
          const certPath = path.join(uploadDir, product.certificate);
          if (fs.existsSync(certPath)) {
              fs.unlinkSync(certPath);
          }
      }
      const qrPath = path.join(uploadDir, `qr-${productId}.png`);
      if (fs.existsSync(qrPath)) {
          fs.unlinkSync(qrPath);
      }
    } catch (fileErr) {
      console.error('Error deleting product files:', fileErr);
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Transfer product
app.post('/api/transfer/:id', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const productId = req.params.id;
  const { toUser, location } = req.body;
  try {
    // Verify product exists
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Check if product has already been transferred and is active
    const history = blockchain.getProductHistory(productId);
    const transfers = history.filter(h => h.type === 'transfer');
    if (transfers.length > 0 && !product.deletedByVendor) {
        return res.status(400).json({ error: 'Product already transferred. Vendor must delete it to allow re-transfer.' });
    }

    // When a product is transferred by the producer, it's back in circulation.
    // Reset the deletedByVendor flag so the transfer history is visible again.
    if (product.deletedByVendor) {
        product.deletedByVendor = false;
        await product.save();
    }
    // Add blockchain transaction
    blockchain.addTransaction({
      type: 'transfer',
      productId,
      fromUser: req.session.user.username,
      toUser,
      location,
      timestamp: Date.now()
    });
    blockchain.minePendingTransactions();
    saveBlockchain();
    res.json({ message: 'Product transferred successfully' });
  } catch (error) {
    console.error('Transfer product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get products transferred to the logged-in vendor
app.get('/api/vendor/products', async (req, res) => {
  if (!req.session.user || req.session.user.type !== 'vendor') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    // Get all products
    const allProducts = await Product.find({ deletedByVendor: { $ne: true } });
    // Filter products where the vendor is the toUser in the latest transfer
    const vendorProducts = [];
    for (const product of allProducts) {
      const history = blockchain.getProductHistory(product._id.toString());
      const transfers = history.filter(h => h.type === 'transfer');
      if (transfers.length > 0) {
        const latestTransfer = transfers[transfers.length - 1];
        if (latestTransfer.details.toUser === req.session.user.username) {
          const qrFilename = `qr-${product._id}.png`;
          const qrPath = path.join(__dirname, 'static', 'image', qrFilename);
          if (!fs.existsSync(qrPath)) {
            const qrData = JSON.stringify({ productId: product._id.toString() });
            const qrDir = path.dirname(qrPath);
            if (!fs.existsSync(qrDir)) {
              fs.mkdirSync(qrDir, { recursive: true });
            }
            await qr.toFile(qrPath, qrData, { width: 300, errorCorrectionLevel: 'H' });
          }
          vendorProducts.push({ ...product.toObject(), blockchainHistory: history, qrUrl: `/static/image/${qrFilename}` });
        }
      }
    }
    res.json(vendorProducts);
  } catch (error) {
    console.error('Get vendor products error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Mark product as delivered
app.post('/api/products/deliver', async (req, res) => {
    if (!req.session.user || !['vendor', 'farmer', 'manufacturer', 'producer'].includes(req.session.user.type)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    const { productIds } = req.body;

    if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
        return res.status(400).json({ error: 'Product IDs are required.' });
    }

    try {
        const productsToUpdate = await Product.find({ _id: { $in: productIds }, delivered: false });

        if (productsToUpdate.length === 0) {
            return res.status(404).json({ error: 'No matching undelivered products found.' });
        }

        const validProductIds = [];
        
        for (const product of productsToUpdate) {
            if (req.session.user.type === 'vendor') {
                // Vendor logic: Check if the product was last transferred to this vendor
                const history = blockchain.getProductHistory(product._id.toString());
                const transfers = history.filter(h => h.type === 'transfer');
                if (transfers.length > 0) {
                    const latestTransfer = transfers[transfers.length - 1];
                    if (latestTransfer.details.toUser === req.session.user.username) {
                        validProductIds.push(product._id);
                    }
                }
            } else {
                // Producer logic: Check if they are the producer
                if (product.producer_username === req.session.user.username) {
                    validProductIds.push(product._id);
                }
            }
        }

        if (validProductIds.length === 0) {
            return res.status(403).json({ error: 'You are not authorized to mark these products as delivered.' });
        }

        const updateResult = await Product.updateMany(
            { _id: { $in: validProductIds } },
            { $set: { delivered: true } }
        );

        // Add a blockchain transaction for each product update
        for (const productId of validProductIds) {
            blockchain.addTransaction({
                type: 'delivery',
                productId,
                deliveredBy: req.session.user.username,
                timestamp: Date.now()
            });
        }
        blockchain.minePendingTransactions();
        await saveBlockchain();

        res.json({ message: `${updateResult.modifiedCount} product(s) marked as delivered.` });
    } catch (error) {
        console.error('Bulk deliver error:', error);
        res.status(500).json({ error: 'Server error during delivery update.' });
    }
});


// Serve static files
app.use(express.static(__dirname));

// Root route to serve index.html
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

app.listen(port, '0.0.0.0', async () => {
  const url = `http://localhost:${port}`;
  console.log(`Server running on port ${port}`);
  console.log(`Project is running at: ${url}`);
  try {
    const open = (await import('open')).default;
    await open(url);
  } catch (err) {
    console.log('Server started. Please open ' + url + ' in your browser.');
  }
});
