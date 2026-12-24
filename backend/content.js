/* AVERON Hotel: starting content. Rooms are copied into data/db.json the first time the server runs;
   after that, prices and room counts are edited in Admin > Rooms. Edit the text below BEFORE the first run,
   or delete data/db.json to re-seed. */

const HOTEL = {
  name: "AVERON",
  full: "AVERON Hotel & Suites",
  tagline: "Where Lagos comes to rest.",
  city: "Victoria Island, Lagos",
  address: "12 Ahmadu Bello Way, Victoria Island, Lagos", // sample address: replace with the real one
  phone: "0803 485 6578",
  email: "averondigital7@gmail.com",
  checkIn: "2:00 PM",
  checkOut: "12:00 noon",
};

const RATES = { vat: 0.075, service: 0.05, breakfastPerPerson: 12000, transfer: 45000 };

const ROOMS = [
  {
    slug: "classic-room", name: "Classic Room", kind: "room", price: 95000, inventory: 14, maxGuests: 2, size: 28, bed: "1 King or 2 Twin", view: "Courtyard garden",
    tagline: "Calm, quiet and beautifully simple.",
    description: "A restful room with warm timber, deep linen and a courtyard outlook. Everything you need after a long Lagos day: a proper bed, strong Wi-Fi, a rainfall shower and blackout curtains that actually work.",
    amenities: ["Fast Wi-Fi", "Air conditioning", "Rainfall shower", "Smart TV", "Work desk", "Minibar", "In-room safe", "Daily housekeeping"],
    palette: ["#2b3a33", "#c9a45c", "#efe6d2"],
  },
  {
    slug: "deluxe-city-view", name: "Deluxe City View", kind: "room", price: 135000, inventory: 10, maxGuests: 2, size: 34, bed: "1 King", view: "Skyline & lagoon glimpse",
    tagline: "Wake up above the city's glow.",
    description: "Floor-to-ceiling windows frame the Victoria Island skyline. A king bed, a reading corner and a marble bathroom with a deep soaking tub make this our most-loved room for couples and solo travellers.",
    amenities: ["Fast Wi-Fi", "Air conditioning", "Soaking tub", "Smart TV", "Nespresso machine", "Minibar", "In-room safe", "Turn-down service"],
    palette: ["#1f3340", "#d8b46a", "#e9eef0"],
  },
  {
    slug: "executive-suite", name: "Executive Suite", kind: "suite", price: 210000, inventory: 6, maxGuests: 3, size: 52, bed: "1 King + sofa bed", view: "Lagoon",
    tagline: "Room to work, room to unwind.",
    description: "A separate living room, a dining table for four and a private work area. Includes lounge access with evening canapés, making it the natural choice for longer stays and business travel.",
    amenities: ["Separate living room", "Lounge access", "Fast Wi-Fi", "Soaking tub & shower", "Nespresso machine", "Dining table", "Smart TV x2", "Turn-down service"],
    palette: ["#33281f", "#c9a45c", "#f0e4cf"],
  },
  {
    slug: "lagoon-terrace-suite", name: "Lagoon Terrace Suite", kind: "terrace", price: 285000, inventory: 4, maxGuests: 4, size: 68, bed: "1 King + 2 Twin", view: "Private terrace over the lagoon",
    tagline: "Your own terrace above the water.",
    description: "A private furnished terrace, two bedrooms' worth of space and sunsets that make the day end properly. Ideal for families and small groups who want to be together without being on top of each other.",
    amenities: ["Private terrace", "Lagoon view", "Kitchenette", "Fast Wi-Fi", "Soaking tub & shower", "Lounge access", "Smart TV x2", "Butler on request"],
    palette: ["#173a3a", "#e2bd72", "#e7f0ec"],
  },
  {
    slug: "presidential-residence", name: "Presidential Residence", kind: "residence", price: 520000, inventory: 1, maxGuests: 5, size: 140, bed: "2 King bedrooms", view: "Panoramic, 18th floor",
    tagline: "The whole top floor, entirely yours.",
    description: "Our signature residence: two king bedrooms, a grand living room, a private dining room with chef service, a study and a panoramic terrace. Airport transfer and daily breakfast are included in every stay.",
    amenities: ["Two king bedrooms", "Private chef on request", "Study", "Panoramic terrace", "Airport transfer included", "Daily breakfast included", "24-hour butler", "Private entrance"],
    palette: ["#1a1a1f", "#d4af61", "#efe9dc"],
  },
];

const EXPERIENCES = [
  { id: "dining", title: "Saffron & Salt", eyebrow: "Dining", text: "Modern Nigerian cooking on an open fire, with a menu that follows the markets. Breakfast, lunch, dinner and a very good Sunday brunch.", kind: "dining" },
  { id: "spa", title: "The Still Room", eyebrow: "Spa & Wellness", text: "Massage, steam, a heated plunge pool and a quiet room with nothing in it but a window. Treatments from 60 minutes.", kind: "spa" },
  { id: "pool", title: "Sky Lagoon", eyebrow: "Rooftop Pool", text: "A 25-metre rooftop pool with cabanas, cold towels and a bar that opens when the sun gets serious.", kind: "pool" },
  { id: "events", title: "Meetings & Events", eyebrow: "Events", text: "A 200-seat ballroom, three boardrooms and a garden terrace for weddings, launches and long lunches.", kind: "lobby" },
];

// SAMPLE quotes for layout only. Replace with real guest feedback before launch.
const REVIEWS = [
  { name: "Sample guest", where: "Replace before launch", text: "Add a real guest review here. Short, specific quotes about the room, the staff or the breakfast work best." },
  { name: "Sample guest", where: "Replace before launch", text: "Reviews appear on the home page. Edit them in backend/content.js." },
  { name: "Sample guest", where: "Replace before launch", text: "Ask guests for permission before publishing their name." },
];

const FAQ = [
  ["What time are check-in and check-out?", "Check-in is from 2:00 PM and check-out is by 12:00 noon. Early check-in and late check-out are available on request, subject to availability."],
  ["How do I pay for my booking?", "Reserve online, then pay by bank transfer using the details on your confirmation. Your booking is confirmed once the front desk matches your payment, usually within a few hours."],
  ["Can I cancel or change my booking?", "Yes. Use Manage booking with your reference and email. Free cancellation up to 48 hours before check-in."],
  ["Do you offer airport transfers?", "Yes. Add a private airport transfer while booking, or ask the front desk. Our driver tracks your flight."],
  ["Is breakfast included?", "Breakfast can be added to any room while booking. It is included in the Presidential Residence."],
  ["Is there parking and a generator?", "Secure on-site parking is free for guests, and the hotel runs on a 24-hour power backup system."],
];

module.exports = { HOTEL, RATES, ROOMS, EXPERIENCES, REVIEWS, FAQ };
