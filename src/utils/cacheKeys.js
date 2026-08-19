const crypto = require('crypto');

const keys = {
  hotelsList: (query) => {
    const hash = crypto.createHash('md5').update(JSON.stringify(query)).digest('hex');
    return `hotels:list:${hash}`;
  },
  hotel: (id) => `hotels:${id}`,
  hotelRooms: (hotelId) => `hotels:${hotelId}:rooms`,
  availability: (roomId, checkIn, checkOut) =>
    `rooms:${roomId}:avail:${checkIn}:${checkOut}`,
};

const patterns = {
  allHotels: 'hotels:*',
  hotel: (id) => `hotels:${id}*`,
  roomAvailability: (roomId) => `rooms:${roomId}:avail:*`,
};

module.exports = { keys, patterns };
