function addIdAlias(Model) {
  const original = Model.prototype.toJSON;
  Model.prototype.toJSON = function toJSON() {
    const values = original ? original.call(this) : { ...this.get() };
    values._id = values.id;
    return values;
  };
}

function sameId(a, b) {
  if (a == null || b == null) return false;
  const left = typeof a === 'object' ? a.id || a._id : a;
  const right = typeof b === 'object' ? b.id || b._id : b;
  return String(left) === String(right);
}

module.exports = { addIdAlias, sameId };
