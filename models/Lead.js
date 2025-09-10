// Placeholder Lead model (in-memory structure)
class Lead {
    constructor(id, name, email, phone, status, ownerId) {
      this.id = id;
      this.name = name;
      this.email = email;
      this.phone = phone;
      this.status = status;
      this.ownerId = ownerId;
    }
  }
  
  module.exports = Lead;
  