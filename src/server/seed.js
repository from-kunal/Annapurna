// Seeds MongoDB with the same demo data as src/client/src/api/mock/seed.js, so the
// demo script and the UI look identical against the mock and the real API.
//
//   npm run seed        (from the repo root)
//   npm run seed        (from the repo root)
import './src/config/env.js'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import User from './src/models/User.js'
import Listing from './src/models/Listing.js'
import Claim from './src/models/Claim.js'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const at = (offset) => new Date(Date.now() + offset)
const ago = (offset) => new Date(Date.now() - offset)

async function seed() {
  await mongoose.connect(process.env.MONGO_URI)
  await Promise.all([Claim.deleteMany({}), Listing.deleteMany({}), User.deleteMany({})])

  const password = await bcrypt.hash('password123', 10)

  const userRows = [
    { key: 'admin', name: 'Annapurna Admin', email: 'admin@annapurna.np', role: 'admin', orgName: 'Annapurna', city: 'Dhangadhi', phone: '+977-9800000001' },
    { key: 'hotel', name: 'Bikash Joshi', email: 'hotel@annapurna.np', role: 'donor', orgName: 'Hotel Devotee', city: 'Dhangadhi', phone: '+977-9800000002' },
    { key: 'grand', name: 'Ramesh Bista', email: 'grand@annapurna.np', role: 'donor', orgName: 'Sunrise Grand Hotel', city: 'Dhangadhi', phone: '+977-9800000003' },
    { key: 'bakery', name: 'Sunita Thapa', email: 'bakery@annapurna.np', role: 'donor', orgName: 'Far West Bakery', city: 'Dhangadhi', phone: '+977-9800000004' },
    { key: 'pahuna', name: 'Hari Prasad Bhatta', email: 'pahuna@annapurna.np', role: 'donor', orgName: 'Pahuna Bhojnalaya', city: 'Dhangadhi', phone: '+977-9800000005' },
    { key: 'dairy', name: 'Krishna Rana', email: 'dairy@annapurna.np', role: 'donor', orgName: 'Shree Dairy', city: 'Dhangadhi', phone: '+977-9800000006' },
    { key: 'sahara', name: 'Priya Chaudhary', email: 'sahara@annapurna.np', role: 'ngo', orgName: 'Sahara Sewa Samaj', city: 'Dhangadhi', phone: '+977-9812345678' },
    { key: 'hope', name: 'Deepak Rawal', email: 'hope@annapurna.np', role: 'ngo', orgName: 'Hope Nepal Foundation', city: 'Dhangadhi', phone: '+977-9812345679' },
    { key: 'foodbank', name: 'Anita Kumari', email: 'foodbank@annapurna.np', role: 'ngo', orgName: 'Sudurpashchim Food Bank', city: 'Dhangadhi', phone: '+977-9812345680' },
    { key: 'customer', name: 'Sita Sharma', email: 'customer@annapurna.np', role: 'customer', organizationType: 'individual', orgName: 'Sita Sharma', city: 'Dhangadhi', phone: '+977-9812345681', emailVerified: true },
    { key: 'supermarket', name: 'Amit Bhandari', email: 'freshmart@annapurna.np', role: 'supermarket', organizationType: 'supermarket', organizationVerified: true, isVerifiedOrganization: true, emailVerified: true, orgName: 'FreshMart Dhangadhi', city: 'Dhangadhi', phone: '+977-9812345682' },
  ]
  const users = await User.insertMany(userRows.map(({ key, ...user }) => ({
    ...user,
    emailVerified: true,
    password,
  })))
  const user = Object.fromEntries(users.map((doc, index) => [userRows[index].key, doc]))

  const listingRows = [
    // ── live on the feed right now ──
    { key: 'lst_sale_001', title: 'Fresh milk packs', description: 'Unopened, chilled milk packs close to expiry.', category: 'dairy', quantity: 20, remainingQuantity: 20, unit: 'packs', pickupAddress: 'FreshMart Dhangadhi, Main Road', city: 'Dhangadhi', pickupFrom: at(30 * MIN), pickupUntil: at(150 * MIN), donor: 'supermarket', listingType: 'sale', expiresAt: at(36 * HOUR), productCategory: 'products', productCondition: 'sealed', mrp: 120, salePrice: 60 },
    { key: 'lst_001', title: '30 Dal Bhat Tarkari Sets', description: 'Freshly cooked dal, bhat, aloo tarkari and achar. Packed in steel containers.', category: 'cooked', quantity: 30, unit: 'meals', pickupAddress: 'Hospital Road, Dhangadhi-4', city: 'Dhangadhi', pickupFrom: at(20 * MIN), pickupUntil: at(80 * MIN), donor: 'hotel' },
    { key: 'lst_002', title: '18 Fresh Sel Roti', description: 'Made this morning, no preservatives. Best eaten today.', category: 'bakery', quantity: 18, unit: 'pieces', pickupAddress: 'Station Road, Dhangadhi-2', city: 'Dhangadhi', pickupFrom: at(40 * MIN), pickupUntil: at(130 * MIN), donor: 'bakery' },
    { key: 'lst_003', title: '24 Sealed Chiura Packs', description: 'Beaten rice with fresh curd, sealed and ready to serve.', category: 'packaged', quantity: 24, unit: 'packs', pickupAddress: 'Main Bazaar, Dhangadhi-1', city: 'Dhangadhi', pickupFrom: at(60 * MIN), pickupUntil: at(200 * MIN), donor: 'pahuna' },
    { key: 'lst_004', title: '8 L Buffalo Milk', description: 'Chilled in food-grade cans. Collected this evening.', category: 'dairy', quantity: 8, unit: 'litres', pickupAddress: 'Airport Road, Dhangadhi-5', city: 'Dhangadhi', pickupFrom: at(90 * MIN), pickupUntil: at(260 * MIN), donor: 'dairy' },
    { key: 'lst_005', title: '12 kg Gundruk & Sinki', description: 'Sun-dried and fermented greens from our kitchen garden.', category: 'raw', quantity: 12, unit: 'kg', pickupAddress: 'Satti Bazaar, Dhangadhi-6', city: 'Dhangadhi', pickupFrom: at(150 * MIN), pickupUntil: at(420 * MIN), donor: 'grand' },
    { key: 'lst_006', title: '15 Paneer Curry Portions', description: 'Paneer in tomato gravy, cooked at 7 PM. Bring your own containers.', category: 'cooked', quantity: 15, unit: 'meals', pickupAddress: 'Campus Road, Dhangadhi-3', city: 'Dhangadhi', pickupFrom: at(30 * MIN), pickupUntil: at(100 * MIN), donor: 'grand' },
    { key: 'lst_007', title: '40 Veg Momo Plates', description: 'Steamed veg momos with tomato achar. Batch cooked for a cancelled event.', category: 'cooked', quantity: 40, unit: 'meals', pickupAddress: 'Chattis Mauja, Dhangadhi-8', city: 'Dhangadhi', pickupFrom: at(75 * MIN), pickupUntil: at(150 * MIN), donor: 'hotel' },
    { key: 'lst_008', title: '20 Aloo Tama Bowls', description: 'Traditional aloo tama, mildly spiced. Please pick up before closing.', category: 'cooked', quantity: 20, unit: 'meals', pickupAddress: 'Uttari Behedi, Dhangadhi-7', city: 'Dhangadhi', pickupFrom: at(120 * MIN), pickupUntil: at(240 * MIN), donor: 'pahuna' },

    // ── claimed, waiting for the donor to confirm pickup ──
    { key: 'lst_009', title: '60 Veg Chowmein Plates', description: 'Cooked for a wedding that was downsized. Still hot.', category: 'cooked', quantity: 60, unit: 'meals', pickupAddress: 'Chattis Mauja, Dhangadhi-8', city: 'Dhangadhi', pickupFrom: at(45 * MIN), pickupUntil: at(105 * MIN), donor: 'hotel', status: 'claimed' },

    // ── completed history (feeds the admin charts) ──
    { key: 'lst_010', title: '25 Veg Sandwich Packs', category: 'cooked', quantity: 25, unit: 'meals', pickupAddress: 'Hospital Road, Dhangadhi-4', city: 'Dhangadhi', pickupFrom: ago(1 * DAY + 1 * HOUR), pickupUntil: ago(1 * DAY), donor: 'hotel', status: 'picked_up' },
    { key: 'lst_011', title: '50 Dal Bhat Sets', category: 'cooked', quantity: 50, unit: 'meals', pickupAddress: 'Chattis Mauja, Dhangadhi-8', city: 'Dhangadhi', pickupFrom: ago(2 * DAY + 1 * HOUR), pickupUntil: ago(2 * DAY), donor: 'hotel', status: 'picked_up' },
    { key: 'lst_012', title: '30 Momo Plates', category: 'cooked', quantity: 30, unit: 'meals', pickupAddress: 'Campus Road, Dhangadhi-3', city: 'Dhangadhi', pickupFrom: ago(2 * DAY + 4 * HOUR), pickupUntil: ago(2 * DAY + 3 * HOUR), donor: 'grand', status: 'picked_up' },
    { key: 'lst_013', title: '20 Sel Roti', category: 'bakery', quantity: 20, unit: 'pieces', pickupAddress: 'Station Road, Dhangadhi-2', city: 'Dhangadhi', pickupFrom: ago(3 * DAY + 1 * HOUR), pickupUntil: ago(3 * DAY), donor: 'bakery', status: 'picked_up' },
    { key: 'lst_014', title: '35 Khichadi Bowls', category: 'cooked', quantity: 35, unit: 'meals', pickupAddress: 'Main Bazaar, Dhangadhi-1', city: 'Dhangadhi', pickupFrom: ago(4 * DAY + 1 * HOUR), pickupUntil: ago(4 * DAY), donor: 'pahuna', status: 'picked_up' },
    { key: 'lst_015', title: '45 Dal Bhat Sets', category: 'cooked', quantity: 45, unit: 'meals', pickupAddress: 'Hospital Road, Dhangadhi-4', city: 'Dhangadhi', pickupFrom: ago(5 * DAY + 1 * HOUR), pickupUntil: ago(5 * DAY), donor: 'hotel', status: 'picked_up' },
    { key: 'lst_016', title: '18 Samosa Plates', category: 'cooked', quantity: 18, unit: 'meals', pickupAddress: 'Uttari Behedi, Dhangadhi-7', city: 'Dhangadhi', pickupFrom: ago(6 * DAY + 1 * HOUR), pickupUntil: ago(6 * DAY), donor: 'pahuna', status: 'picked_up' },
    { key: 'lst_017', title: '22 Curd Cups', category: 'dairy', quantity: 22, unit: 'pieces', pickupAddress: 'Airport Road, Dhangadhi-5', city: 'Dhangadhi', pickupFrom: ago(6 * DAY + 5 * HOUR), pickupUntil: ago(6 * DAY + 4 * HOUR), donor: 'dairy', status: 'picked_up' },

    // ── nobody claimed in time ──
    { key: 'lst_018', title: '10 Veg Pulav Portions', category: 'cooked', quantity: 10, unit: 'meals', pickupAddress: 'Hospital Road, Dhangadhi-4', city: 'Dhangadhi', pickupFrom: ago(2 * DAY + 1 * HOUR), pickupUntil: ago(2 * DAY), donor: 'hotel', status: 'expired' },
  ]
  const listings = await Listing.insertMany(
    listingRows.map(({ key, donor, ...listing }) => ({ ...listing, donor: user[donor]._id })),
  )
  const listing = Object.fromEntries(listings.map((doc, index) => [listingRows[index].key, doc]))

  const claimRows = [
    { listing: 'lst_009', ngo: 'sahara', status: 'pending' },
    { listing: 'lst_010', ngo: 'sahara', status: 'completed', pickedUpAt: ago(1 * DAY - 45 * MIN) },
    { listing: 'lst_011', ngo: 'foodbank', status: 'completed', pickedUpAt: ago(2 * DAY - 50 * MIN) },
    { listing: 'lst_012', ngo: 'hope', status: 'completed', pickedUpAt: ago(2 * DAY + 2 * HOUR) },
    { listing: 'lst_013', ngo: 'sahara', status: 'completed', pickedUpAt: ago(3 * DAY - 40 * MIN) },
    { listing: 'lst_014', ngo: 'foodbank', status: 'completed', pickedUpAt: ago(4 * DAY - 50 * MIN) },
    { listing: 'lst_015', ngo: 'sahara', status: 'completed', pickedUpAt: ago(5 * DAY - 55 * MIN) },
    { listing: 'lst_016', ngo: 'hope', status: 'completed', pickedUpAt: ago(6 * DAY - 40 * MIN) },
    { listing: 'lst_017', ngo: 'foodbank', status: 'completed', pickedUpAt: ago(6 * DAY + 3 * HOUR) },
  ]
  await Claim.insertMany(
    claimRows.map((row) => ({
      listing: listing[row.listing]._id,
      ngo: user[row.ngo]._id,
      status: row.status,
      pickedUpAt: row.pickedUpAt || null,
    })),
  )

  console.log(`Seeded ${users.length} users, ${listings.length} listings, ${claimRows.length} claims`)
  console.log('Demo password: password123')
  await mongoose.disconnect()
}

seed().catch(async (error) => {
  console.error(error)
  await mongoose.disconnect()
  process.exit(1)
})
