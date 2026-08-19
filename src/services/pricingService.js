const { gstPercent } = require('../constants/oyo');

function discountFromOriginal(original, selling) {
  if (!original || original <= selling) return 0;
  return Math.round(((original - selling) / original) * 100);
}

function quoteStay({ room, hotel, user, nights = 1, hours = 0, stayType = 'overnight', guests = 1, roomsBooked = 1, couponDiscount = 0 }) {
  const bookedRooms = roomsBooked || 1;
  let roomFare = 0;
  let extraGuest = 0;

  if (stayType === 'hourly') {
    const hrs = Math.max(hours || room.minHours || 3, room.minHours || 3);
    roomFare = (room.hourlyPrice || Math.round(room.pricePerNight / 8)) * hrs * bookedRooms;
    nights = 0;
    hours = hrs;
  } else {
    roomFare = room.pricePerNight * nights * bookedRooms;
    const included = room.maxGuests * bookedRooms;
    const extraGuests = Math.max(guests - included, 0);
    extraGuest = extraGuests * (room.extraGuestCharge || 0) * nights;
  }

  const originalFare = (room.originalPricePerNight || room.pricePerNight) * (stayType === 'hourly' ? hours : nights) * bookedRooms;
  const listDiscount = Math.max(originalFare - roomFare, 0);

  const wizardActive = Boolean(user && typeof user.isWizardActive === 'function' ? user.isWizardActive() : user?.wizardMember);
  const afterList = roomFare + extraGuest;
  const wizardDiscount = wizardActive ? Math.round(afterList * 0.1) : 0;
  const afterWizard = Math.max(afterList - wizardDiscount - couponDiscount, 0);
  const taxRate = gstPercent(room.pricePerNight);
  const taxes = Math.round((afterWizard * taxRate) / 100);
  const total = afterWizard + taxes;

  return {
    stayType,
    nights,
    hours,
    roomFare,
    extraGuest,
    originalFare,
    discount: listDiscount,
    discountPercent: discountFromOriginal(room.originalPricePerNight || room.pricePerNight, room.pricePerNight),
    couponDiscount,
    wizardDiscount,
    taxes,
    gstPercent: taxRate,
    total: Math.max(Math.round(total), 0),
    freeCancellation: Boolean(hotel?.freeCancellation),
    cancellationHoursBefore: hotel?.cancellationHoursBefore || 24,
    payAtHotel: Boolean(hotel?.payAtHotel),
  };
}

function cancellationRefundPercent(hotel, checkIn) {
  const hoursToCheckIn = (new Date(checkIn).getTime() - Date.now()) / (1000 * 60 * 60);
  const freeBefore = hotel?.cancellationHoursBefore || 24;
  if (hotel?.freeCancellation && hoursToCheckIn >= freeBefore) return 100;
  if (hoursToCheckIn >= 24) return 50;
  return 0;
}

module.exports = { quoteStay, gstPercent, discountFromOriginal, cancellationRefundPercent };
