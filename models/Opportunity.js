// Placeholder Opportunity model (in-memory structure)
class Opportunity {
    constructor(id, title, value, stage, ownerId, leadId) {
      this.id = id;
      this.title = title;
      this.value = value;
      this.stage = stage;
      this.ownerId = ownerId;
      this.leadId = leadId;
    }
  }
  
  module.exports = Opportunity;
  