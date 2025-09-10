const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Simple in-memory database (replace with MongoDB for production)
let users = [
  { 
    id: 'u1', 
    name: 'John Rep', 
    email: 'rep@demo.com', 
    password: '$2b$10$AOmws1jjN4IzKfu.qb5p9OzfGCuFQffoFs58yuHHXNNI2ae.GrGUu', // password: demo123
    role: 'rep' 
  },
  { 
    id: 'u2', 
    name: 'Jane Manager', 
    email: 'manager@demo.com', 
    password: '$2b$10$XTJ3zjKjqUMfwtRgzSjTB.HyqmOs56XIsqMFQaFvBN7LDWgxYiOtG', // password: demo123
    role: 'manager' 
  }
];

let leads = [
  { id: 'l1', name: 'Bob Buyer', email: 'bob@buyer.com', phone: '1234567890', status: 'New', ownerId: 'u1' },
  { id: 'l2', name: 'Alice Prospect', email: 'alice@prospect.com', phone: '0987654321', status: 'Contacted', ownerId: 'u1' },
  { id: 'l3', name: 'Charlie Client', email: 'charlie@client.com', phone: '5555555555', status: 'New', ownerId: 'u2' }
];

let opportunities = [
  { id: 'o1', title: 'Bob Buyer - First Deal', value: 5000, stage: 'Discovery', ownerId: 'u1', leadId: 'l1' },
  { id: 'o2', title: 'Alice Prospect - Big Sale', value: 15000, stage: 'Proposal', ownerId: 'u1', leadId: 'l2' }
];

// Auth middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// AUTH ROUTES
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'your-secret-key',
    { expiresIn: '24h' }
  );

  res.json({ 
    token, 
    user: { id: user.id, name: user.name, email: user.email, role: user.role } 
  });
});

app.post('/api/signup', async (req, res) => {
  const { name, email, password, role = 'rep' } = req.body;
  
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ error: 'User already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = {
    id: 'u' + Date.now(),
    name,
    email,
    password: hashedPassword,
    role
  };

  users.push(newUser);
  res.status(201).json({ message: 'User created successfully' });
});

// LEADS ROUTES
app.get('/api/leads', authenticateToken, (req, res) => {
  let userLeads = leads;
  
  // Filter by role - reps see only their leads, managers see all
  if (req.user.role === 'rep') {
    userLeads = leads.filter(lead => lead.ownerId === req.user.id);
  }
  
  res.json(userLeads);
});

app.post('/api/leads', authenticateToken, (req, res) => {
  const { name, email, phone, status = 'New' } = req.body;
  
  const newLead = {
    id: 'l' + Date.now(),
    name,
    email,
    phone,
    status,
    ownerId: req.user.id
  };
  
  leads.push(newLead);
  res.status(201).json(newLead);
});

app.put('/api/leads/:id', authenticateToken, (req, res) => {
  const leadIndex = leads.findIndex(l => l.id === req.params.id);
  
  if (leadIndex === -1) {
    return res.status(404).json({ error: 'Lead not found' });
  }

  // Check permission - reps can only update their own leads
  if (req.user.role === 'rep' && leads[leadIndex].ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Permission denied' });
  }

  leads[leadIndex] = { ...leads[leadIndex], ...req.body };
  res.json(leads[leadIndex]);
});

app.delete('/api/leads/:id', authenticateToken, (req, res) => {
  const leadIndex = leads.findIndex(l => l.id === req.params.id);
  
  if (leadIndex === -1) {
    return res.status(404).json({ error: 'Lead not found' });
  }

  // Check permission
  if (req.user.role === 'rep' && leads[leadIndex].ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Permission denied' });
  }

  leads.splice(leadIndex, 1);
  res.json({ message: 'Lead deleted successfully' });
});

// Convert Lead to Opportunity
app.post('/api/leads/:id/convert', authenticateToken, (req, res) => {
  const lead = leads.find(l => l.id === req.params.id);
  
  if (!lead) {
    return res.status(404).json({ error: 'Lead not found' });
  }

  // Check permission
  if (req.user.role === 'rep' && lead.ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Permission denied' });
  }

  const { title, value } = req.body;
  
  // Create opportunity
  const newOpportunity = {
    id: 'o' + Date.now(),
    title: title || `${lead.name} - Opportunity`,
    value: value || 0,
    stage: 'Discovery',
    ownerId: lead.ownerId,
    leadId: lead.id
  };

  opportunities.push(newOpportunity);

  // Update lead status
  const leadIndex = leads.findIndex(l => l.id === req.params.id);
  leads[leadIndex].status = 'Qualified';

  res.json(newOpportunity);
});

// OPPORTUNITIES ROUTES
app.get('/api/opportunities', authenticateToken, (req, res) => {
  let userOpportunities = opportunities;
  
  // Filter by role
  if (req.user.role === 'rep') {
    userOpportunities = opportunities.filter(opp => opp.ownerId === req.user.id);
  }
  
  res.json(userOpportunities);
});

app.put('/api/opportunities/:id', authenticateToken, (req, res) => {
  const oppIndex = opportunities.findIndex(o => o.id === req.params.id);
  
  if (oppIndex === -1) {
    return res.status(404).json({ error: 'Opportunity not found' });
  }

  // Check permission
  if (req.user.role === 'rep' && opportunities[oppIndex].ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Permission denied' });
  }

  opportunities[oppIndex] = { ...opportunities[oppIndex], ...req.body };
  res.json(opportunities[oppIndex]);
});

// DASHBOARD STATS
app.get('/api/dashboard', authenticateToken, (req, res) => {
  let userLeads = leads;
  let userOpportunities = opportunities;
  
  if (req.user.role === 'rep') {
    userLeads = leads.filter(lead => lead.ownerId === req.user.id);
    userOpportunities = opportunities.filter(opp => opp.ownerId === req.user.id);
  }

  const stats = {
    leadsByStatus: {
      New: userLeads.filter(l => l.status === 'New').length,
      Contacted: userLeads.filter(l => l.status === 'Contacted').length,
      Qualified: userLeads.filter(l => l.status === 'Qualified').length
    },
    opportunitiesByStage: {
      Discovery: userOpportunities.filter(o => o.stage === 'Discovery').length,
      Proposal: userOpportunities.filter(o => o.stage === 'Proposal').length,
      Won: userOpportunities.filter(o => o.stage === 'Won').length,
      Lost: userOpportunities.filter(o => o.stage === 'Lost').length
    },
    totalValue: userOpportunities.reduce((sum, opp) => sum + opp.value, 0)
  };

  res.json(stats);
});

// Serve HTML files
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 CRM Server running on http://localhost:${PORT}`);
  console.log('\n📋 Demo Credentials:');
  console.log('👤 Rep: rep@demo.com / demo123');
  console.log('👨‍💼 Manager: manager@demo.com / demo123');
  console.log('\n📁 Project Structure Ready!');
});