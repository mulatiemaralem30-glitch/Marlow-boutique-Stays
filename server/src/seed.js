import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { hashPassword } from './auth.js';
import { addDaysISO, priceStay, todayISO } from './dates.js';
import { closeDb, initDb, query, withTransaction } from './db.js';

const SEED_HOTELS = [
  {
    name: 'Kamo River Ryokan',
    slug: 'kamo-river-ryokan',
    city: 'Kyoto',
    country: 'Japan',
    address: '412 Kiyamachi-dori, Nakagyo Ward, Kyoto',
    description:
      'A cedar-framed sanctuary along the Kamo River with private tatami courtyards, hinoki soaking tubs, and quiet lantern-lit corridors steps from Gion.',
    phone: '+81 75 555 0142',
    email: 'stay@kamoryokan.example',
    starRating: 4.9,
    checkInTime: '15:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours before check-in. Quiet hours begin at 22:00. Indoor slippers are provided at the genkan.',
    imageUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Garden Tatami Room',
        description: 'Shoji-screened retreat overlooking a raked moss garden with deep cedar bath.',
        capacity: 2,
        pricePerNight: 290,
        totalUnits: 4,
        amenities: ['Hinoki Tub', 'Tea Ceremony Set', 'Garden View', 'Wi-Fi', 'Breakfast Included'],
        imageUrl: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Riverfront Corner Suite',
        description: 'Expansive corner suite with private balcony above the willow-lined river.',
        capacity: 4,
        pricePerNight: 440,
        totalUnits: 2,
        amenities: ['River Balcony', 'Private Onsen', 'Yukata Robes', 'Espresso Bar', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Casa da Calçada',
    slug: 'casa-da-calcada',
    city: 'Lisbon',
    country: 'Portugal',
    address: 'Rua da Escola Politécnica 88, Príncipe Real, Lisbon',
    description:
      'A restored 19th-century townhouse bathed in Atlantic light, featuring hand-painted azulejos, terracotta terraces, and a courtyard orange grove.',
    phone: '+351 21 555 0194',
    email: 'hola@casadacalcada.example',
    starRating: 4.7,
    checkInTime: '14:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours before arrival. Pets are welcome in garden-level rooms upon request.',
    imageUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Azulejo Classic Double',
        description: 'High-ceilinged room with restored tilework and French doors onto a Juliet balcony.',
        capacity: 2,
        pricePerNight: 195,
        totalUnits: 5,
        amenities: ['Juliet Balcony', 'Rain Shower', 'Artisan Breakfast', 'Air Conditioning', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Tagus Terrace Loft',
        description: 'Top-floor loft with private terracotta sun terrace and sweeping rooftops view.',
        capacity: 3,
        pricePerNight: 310,
        totalUnits: 2,
        amenities: ['Private Terrace', 'Lounge Sofa', 'Espresso Machine', 'Soaking Tub', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Palazzo Limone',
    slug: 'palazzo-limone',
    city: 'Ravello',
    country: 'Italy',
    address: 'Via San Giovanni del Toro 19, Ravello, Amalfi Coast',
    description:
      'Perched high above the Tyrrhenian Sea among terraced lemon groves, Palazzo Limone pairs vaulted stone architecture with cliffside infinity views.',
    phone: '+39 089 555 0177',
    email: 'concierge@palazzolimone.example',
    starRating: 4.9,
    checkInTime: '15:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours prior to check-in. Airport transfers from Naples can be arranged through concierge.',
    imageUrl: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Lemon Grove Deluxe',
        description: 'Cool travertine floors and shaded pergola opening onto fragrant citrus terraces.',
        capacity: 2,
        pricePerNight: 340,
        totalUnits: 4,
        amenities: ['Garden Pergola', 'Marble Bath', 'Pool Access', 'Breakfast Included', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Cliffside Panorama Suite',
        description: 'Private plunge pool terrace overlooking the Amalfi coastline at sunset.',
        capacity: 4,
        pricePerNight: 560,
        totalUnits: 2,
        amenities: ['Private Plunge Pool', 'Sea View', 'Separate Living Room', 'Butler Pantry', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Hotel Tierra Calma',
    slug: 'hotel-tierra-calma',
    city: 'Oaxaca',
    country: 'Mexico',
    address: 'Calle Macedonio Alcalá 305, Centro, Oaxaca de Juárez',
    description:
      'Built from warm rammed earth and volcanic cantera stone, Tierra Calma surrounds a tranquil cactus courtyard with rooftop mezcal tastings.',
    phone: '+52 951 555 0128',
    email: 'bienvenidos@tierracalma.example',
    starRating: 4.6,
    checkInTime: '14:00',
    checkOutTime: '12:00',
    policies:
      'Free cancellation up to 48 hours before arrival. Complimentary morning pan dulce and single-origin coffee in the courtyard.',
    imageUrl: 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Courtyard Adobe King',
        description: 'Hand-loomed Oaxacan textiles, lime-washed walls, and shaded courtyard hammock.',
        capacity: 2,
        pricePerNight: 165,
        totalUnits: 6,
        amenities: ['Courtyard Hammock', 'Artisan Linens', 'Rain Shower', 'Complimentary Coffee', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Sierra Madre Family Casita',
        description: 'Two-bedroom adobe casita with private rooftop lounge and outdoor clay fireplace.',
        capacity: 4,
        pricePerNight: 275,
        totalUnits: 3,
        amenities: ['Two Bedrooms', 'Rooftop Fireplace', 'Kitchenette', 'Courtyard Access', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Eldur Harbour House',
    slug: 'eldur-harbour-house',
    city: 'Reykjavik',
    country: 'Iceland',
    address: 'Grandagarður 24, Vesturbær, Reykjavik',
    description:
      'Minimalist Nordic timber and basalt design overlooking Faxaflói Bay, complete with rooftop geothermal soaking pools and hearthside dining.',
    phone: '+354 555 0183',
    email: 'hello@eldurhouse.example',
    starRating: 4.5,
    checkInTime: '15:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours before check-in. Aurora wake-up alerts available at the front desk.',
    imageUrl: 'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Nordic Harbour Queen',
        description: 'Heated oak floors, wool throws, and picture windows facing the fishing harbour.',
        capacity: 2,
        pricePerNight: 230,
        totalUnits: 5,
        amenities: ['Geothermal Rooftop Pool', 'Heated Floors', 'Harbour View', 'Sauna Access', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Aurora Glass Studio',
        description: 'Corner studio with angled skylight framing northern skies and deep soaking tub.',
        capacity: 3,
        pricePerNight: 360,
        totalUnits: 2,
        amenities: ['Skylight View', 'Soaking Tub', 'Espresso Bar', 'Heated Floors', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Riad Zellige',
    slug: 'riad-zellige',
    city: 'Marrakech',
    country: 'Morocco',
    address: 'Derb Sidi Ahmed Soussi 14, Medina, Marrakech',
    description:
      'Hidden behind a cedarwood door in the Medina, Riad Zellige centers around an emerald mosaic pool, fragrant jasmine, and a sunlit Atlas terrace.',
    phone: '+212 524 55 0165',
    email: 'salam@riadzellige.example',
    starRating: 4.8,
    checkInTime: '14:00',
    checkOutTime: '12:00',
    policies:
      'Free cancellation up to 48 hours prior to arrival. Traditional mint tea and pastries served upon check-in.',
    imageUrl: 'https://images.unsplash.com/photo-1539650116574-8efeb43e2750?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Patio Brass Alcove',
        description: 'Tadelakt plaster walls, carved cedar shutters, and direct access to the plunge pool.',
        capacity: 2,
        pricePerNight: 175,
        totalUnits: 4,
        amenities: ['Pool Courtyard', 'Breakfast Included', 'Hammam Access', 'Air Conditioning', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Atlas Roof Suite',
        description: 'Private rooftop pergola with Berber daybed and panoramic views of the Medina.',
        capacity: 4,
        pricePerNight: 295,
        totalUnits: 2,
        amenities: ['Private Terrace', 'Fireplace', 'Hammam Ritual', 'Breakfast Included', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'The Brunnen Atelier',
    slug: 'the-brunnen-atelier',
    city: 'Zurich',
    country: 'Switzerland',
    address: 'Neumarkt 17, Altstadt, Zurich',
    description:
      'An intimate design hotel inside a former guildhall in Zurich Old Town, blending museum-grade Swiss carpentry with calm library lounges.',
    phone: '+41 44 555 0119',
    email: 'desk@brunnenatelier.example',
    starRating: 4.6,
    checkInTime: '15:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours before arrival. Complimentary Zurich public transit pass included for every night.',
    imageUrl: 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Guildhall Studio',
        description: 'Warm walnut paneling, Swiss down bedding, and soundproofed courtyard windows.',
        capacity: 2,
        pricePerNight: 270,
        totalUnits: 5,
        amenities: ['Transit Pass', 'Library Lounge', 'Espresso Machine', 'Walk-in Shower', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Limmat Loft Residence',
        description: 'Split-level residence with dining table, soaking tub, and spire views.',
        capacity: 3,
        pricePerNight: 410,
        totalUnits: 2,
        amenities: ['Split-Level Loft', 'Soaking Tub', 'Kitchenette', 'Transit Pass', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Dean Village Manor',
    slug: 'dean-village-manor',
    city: 'Edinburgh',
    country: 'United Kingdom',
    address: '11 Damside, Dean Village, Edinburgh',
    description:
      'Sandstone riverside manor tucked beneath weeping willows along the Water of Leith, featuring wood-burning hearths and a whisky reading room.',
    phone: '+44 131 555 0148',
    email: 'welcome@deanvillagemanor.example',
    starRating: 4.7,
    checkInTime: '14:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours before check-in. Afternoon tea service runs daily from 14:30 to 17:00.',
    imageUrl: 'https://images.unsplash.com/photo-1568084680786-a84f91d1153c?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Willow Creek Double',
        description: 'Tartan wool drapery, brass reading lamps, and views over the stone weir.',
        capacity: 2,
        pricePerNight: 215,
        totalUnits: 4,
        amenities: ['River View', 'Roll-top Bath', 'Tea & Shortbread', 'Reading Room', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Hearthside Family Suite',
        description: 'Two adjoining bedrooms with working fireplace and private garden terrace.',
        capacity: 4,
        pricePerNight: 345,
        totalUnits: 2,
        amenities: ['Working Fireplace', 'Garden Patio', 'Two Bedrooms', 'Roll-top Bath', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'An Bang Lantern Villa',
    slug: 'an-bang-lantern-villa',
    city: 'Hoi An',
    country: 'Vietnam',
    address: '28 Nguyen Phan Vinh, An Bang, Hoi An',
    description:
      'Breezy coastal pavilions framed by coconut palms and silk lanterns, five minutes by bicycle from Hoi An Ancient Town and soft morning waves.',
    phone: '+84 235 555 0151',
    email: 'stay@lanternvilla.example',
    starRating: 4.8,
    checkInTime: '14:00',
    checkOutTime: '12:00',
    policies:
      'Free cancellation up to 48 hours before check-in. Bicycles and beach towels are complimentary for all guests.',
    imageUrl: 'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Palm Veranda King',
        description: 'Teak louvers, outdoor rain shower, and deep shaded veranda overlooking the pool.',
        capacity: 2,
        pricePerNight: 145,
        totalUnits: 6,
        amenities: ['Private Veranda', 'Free Bicycles', 'Pool Access', 'Breakfast Included', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Ocean Breeze Two-Bedroom Villa',
        description: 'Standalone garden pavilion ideal for families or small groups seeking quiet space.',
        capacity: 5,
        pricePerNight: 260,
        totalUnits: 2,
        amenities: ['Two Bedrooms', 'Outdoor Tub', 'Private Garden', 'Free Bicycles', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Kloof Street Conservatory',
    slug: 'kloof-street-conservatory',
    city: 'Cape Town',
    country: 'South Africa',
    address: '62 Kloof Street, Gardens, Cape Town',
    description:
      'Botanical Victorian manor beneath Table Mountain with a glasshouse breakfast room, saltwater lap pool, and curated Cape Winelands cellar.',
    phone: '+27 21 555 0133',
    email: 'stay@kloofconservatory.example',
    starRating: 4.7,
    checkInTime: '14:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours before check-in. Evening wine hour hosted daily at 17:30 in the conservatory.',
    imageUrl: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Botanical Courtyard Room',
        description: 'Sunlit room dressed in sage linen opening directly onto fern-lined walkways.',
        capacity: 2,
        pricePerNight: 185,
        totalUnits: 4,
        amenities: ['Saltwater Pool', 'Evening Wine Hour', 'Breakfast Included', 'Air Conditioning', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Table Mountain Loft',
        description: 'Upper-level suite with wrap-around balcony framing Lion’s Head and Table Mountain.',
        capacity: 3,
        pricePerNight: 295,
        totalUnits: 2,
        amenities: ['Mountain View', 'Private Balcony', 'Soaking Tub', 'Espresso Bar', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Bryggen Timber Lodge',
    slug: 'bryggen-timber-lodge',
    city: 'Bergen',
    country: 'Norway',
    address: 'Sandviksboder 9, Bergenhus, Bergen',
    description:
      'Restored waterside warehouse along Bergen’s historic fjord inlet with cedar sauna cabins, woollen daybeds, and crisp Nordic morning pastries.',
    phone: '+47 55 55 0162',
    email: 'fjord@bryggenlodge.example',
    starRating: 4.4,
    checkInTime: '15:00',
    checkOutTime: '11:00',
    policies:
      'Free cancellation up to 48 hours prior to arrival. Fjord sauna sessions can be reserved at reception.',
    imageUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Wharfside Cabin King',
        description: 'Exposed pine beams and wide harbour windows facing passing ferries.',
        capacity: 2,
        pricePerNight: 205,
        totalUnits: 5,
        amenities: ['Fjord Sauna', 'Harbour View', 'Heated Floors', 'Breakfast Included', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'Fjord Horizon Suite',
        description: 'Corner timber suite with reading alcove, soaking tub, and private quay balcony.',
        capacity: 4,
        pricePerNight: 330,
        totalUnits: 2,
        amenities: ['Quay Balcony', 'Soaking Tub', 'Fjord Sauna', 'Lounge Area', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
  {
    name: 'Ping River Teak House',
    slug: 'ping-river-teak-house',
    city: 'Chiang Mai',
    country: 'Thailand',
    address: '94 Charoen Rat Road, Wat Ket, Chiang Mai',
    description:
      'Graceful northern Thai teak pavilions shaded by rain trees along the Ping River, steps from ceramic studios and quiet riverside cafes.',
    phone: '+66 53 555 0171',
    email: 'sawasdee@pingteakhouse.example',
    starRating: 4.6,
    checkInTime: '14:00',
    checkOutTime: '12:00',
    policies:
      'Free cancellation up to 48 hours before check-in. Complimentary herbal welcome drink and river boat shuttle.',
    imageUrl: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80',
    rooms: [
      {
        name: 'Rain Tree Garden Room',
        description: 'Carved teak balcony, cotton mosquito canopy, and peaceful courtyard view.',
        capacity: 2,
        pricePerNight: 135,
        totalUnits: 6,
        amenities: ['Garden Balcony', 'Pool Access', 'Breakfast Included', 'Air Conditioning', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1000&q=80',
      },
      {
        name: 'River Pavilion Suite',
        description: 'Expansive riverside pavilion with open-air soaking tub and lounge daybed.',
        capacity: 3,
        pricePerNight: 225,
        totalUnits: 3,
        amenities: ['Riverfront Deck', 'Open-Air Tub', 'Daybed Lounge', 'Breakfast Included', 'Wi-Fi'],
        imageUrl: 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1000&q=80',
      },
    ],
  },
];

export async function seedIfEmpty() {
  const existing = await query('SELECT COUNT(*)::int AS count FROM hotels');
  if (Number(existing[0]?.count || 0) > 0) {
    return { seeded: false };
  }

  return withTransaction(async (tx) => {
    const doubleCheck = await tx.query('SELECT COUNT(*)::int AS count FROM hotels');
    if (Number(doubleCheck[0]?.count || 0) > 0) {
      return { seeded: false };
    }

    const adminId = crypto.randomUUID();
    const guestId = crypto.randomUUID();
    const adminHash = await hashPassword('AdminPass123!');
    const guestHash = await hashPassword('GuestPass123!');

    await tx.query(
      `INSERT INTO users (id, full_name, email, password_hash, phone, role)
       VALUES ($1, $2, $3, $4, $5, $6), ($7, $8, $9, $10, $11, $12)`,
      [
        adminId,
        'Clara Vance (Host Admin)',
        'admin@marlow.test',
        adminHash,
        '+1 415 555 0100',
        'admin',
        guestId,
        'Julian Mercer',
        'guest@marlow.test',
        guestHash,
        '+1 415 555 0188',
        'guest',
      ],
    );

    const insertedRooms = [];

    for (const hotel of SEED_HOTELS) {
      const hotelId = crypto.randomUUID();
      await tx.query(
        `INSERT INTO hotels (
          id, name, slug, city, country, address, description,
          phone, email, star_rating, check_in_time, check_out_time, policies, image_url
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          hotelId,
          hotel.name,
          hotel.slug,
          hotel.city,
          hotel.country,
          hotel.address,
          hotel.description,
          hotel.phone,
          hotel.email,
          hotel.starRating,
          hotel.checkInTime,
          hotel.checkOutTime,
          hotel.policies,
          hotel.imageUrl,
        ],
      );

      for (const room of hotel.rooms) {
        const roomId = crypto.randomUUID();
        await tx.query(
          `INSERT INTO room_types (
            id, hotel_id, name, description, capacity, price_per_night, total_units, amenities, image_url
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            roomId,
            hotelId,
            room.name,
            room.description,
            room.capacity,
            room.pricePerNight,
            room.totalUnits,
            JSON.stringify(room.amenities),
            room.imageUrl,
          ],
        );
        insertedRooms.push({
          hotelId,
          roomId,
          pricePerNight: room.pricePerNight,
          hotelSlug: hotel.slug,
        });
      }
    }

    // Create sample bookings for the demo guest so Guest & Admin views are populated immediately.
    const today = todayISO();
    const sampleSpecs = [
      {
        room: insertedRooms[0],
        reference: 'MRW-104281',
        checkIn: addDaysISO(today, 14),
        checkOut: addDaysISO(today, 17),
        guests: 2,
        status: 'confirmed',
        paymentStatus: 'paid',
        specialRequests: 'Late evening check-in around 19:30, extra green tea set if possible.',
      },
      {
        room: insertedRooms[2],
        reference: 'MRW-104295',
        checkIn: addDaysISO(today, 28),
        checkOut: addDaysISO(today, 31),
        guests: 2,
        status: 'pending',
        paymentStatus: 'unpaid',
        specialRequests: 'Upper floor room with morning sunlight.',
      },
      {
        room: insertedRooms[6],
        reference: 'MRW-103912',
        checkIn: addDaysISO(today, 45),
        checkOut: addDaysISO(today, 47),
        guests: 1,
        status: 'cancelled',
        paymentStatus: 'refunded',
        specialRequests: 'Quiet courtyard room.',
      },
    ];

    for (const spec of sampleSpecs) {
      const pricing = priceStay(spec.room.pricePerNight, spec.checkIn, spec.checkOut);
      const bookingId = crypto.randomUUID();
      await tx.query(
        `INSERT INTO bookings (
          id, reference, user_id, hotel_id, room_type_id,
          check_in, check_out, guests, nights, nightly_rate, service_fee, total_price,
          status, payment_status, guest_name, guest_phone, special_requests
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          bookingId,
          spec.reference,
          guestId,
          spec.room.hotelId,
          spec.room.roomId,
          spec.checkIn,
          spec.checkOut,
          spec.guests,
          pricing.nights,
          pricing.nightlyRate,
          pricing.serviceFee,
          pricing.total,
          spec.status,
          spec.paymentStatus,
          'Julian Mercer',
          '+1 415 555 0188',
          spec.specialRequests,
        ],
      );

      if (spec.paymentStatus === 'paid') {
        await tx.query(
          `INSERT INTO payments (id, booking_id, amount, method, status, note)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [crypto.randomUUID(), bookingId, pricing.total, 'card', 'paid', 'Visa ending in 4242'],
        );
      } else if (spec.paymentStatus === 'refunded') {
        await tx.query(
          `INSERT INTO payments (id, booking_id, amount, method, status, note)
           VALUES ($1, $2, $3, $4, $5, $6), ($7, $8, $9, $10, $11, $12)`,
          [
            crypto.randomUUID(),
            bookingId,
            pricing.total,
            'card',
            'paid',
            'Visa ending in 4242',
            crypto.randomUUID(),
            bookingId,
            pricing.total,
            'card',
            'refunded',
            'Full refund upon guest cancellation',
          ],
        );
      }
    }

    return { seeded: true, hotels: SEED_HOTELS.length };
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  initDb()
    .then(() => seedIfEmpty())
    .then((result) => {
      console.log(result.seeded ? `Seeded ${result.hotels} hotels.` : 'Database already seeded.');
      return closeDb();
    })
    .catch((error) => {
      console.error('Seed failed:', error);
      process.exitCode = 1;
    });
}
