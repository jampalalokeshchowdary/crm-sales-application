// User.js
const bcrypt = require('bcrypt');

class User {
  constructor(id, name, email, password, role) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.password = password;
    this.role = role;
  }
}

// Pre-hashed password for demo123
const hashedPassword = bcrypt.hashSync('demo123', 10);

const users = [
  new User('u1', 'John Rep', 'rep@demo.com', hashedPassword, 'rep'),
  new User('u2', 'Jane Manager', 'manager@demo.com', hashedPassword, 'manager')
];

module.exports = users;
