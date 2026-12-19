// Static Indian Festival, Cultural Ritual & Seasonal Demand Calendar
// (Pure calendar reference metadata — contains zero transaction or merchant dataset values)

export const INDIAN_FESTIVALS = [
  {
    name: 'Makar Sankranti / Pongal',
    month: 1,
    day: 14,
    season: 'Winter Harvest',
    demandDrivers: ['Sweets & jaggery', 'Traditional apparel', 'Home puja essentials', 'Family gifting'],
    actionPlaybook: 'Create festive family combo packs and run morning UPI cashback prompts.',
  },
  {
    name: 'Maha Shivaratri',
    month: 2,
    day: 26,
    season: 'Late Winter',
    demandDrivers: ['Fruits & fasting foods', 'Puja items', 'Flowers & dairy'],
    actionPlaybook: 'Stock fasting essentials and promote quick scan-and-pay queues for evening rush.',
  },
  {
    name: 'Holi',
    month: 3,
    day: 14,
    season: 'Spring',
    demandDrivers: ['Organic colours', 'Beverages & snacks', 'Festive wear', 'Sweet boxes'],
    actionPlaybook: 'Bundle snacks/refreshments for group orders and extend pre-festival evening hours.',
  },
  {
    name: 'Ugadi / Gudi Padwa',
    month: 3,
    day: 30,
    season: 'New Year & Spring',
    demandDrivers: ['New clothes', 'Gold & electronics', 'Mango/neem festive groceries', 'Home upgrades'],
    actionPlaybook: 'Launch auspicious New Year bundle discounts targeting repeat UPI customers.',
  },
  {
    name: 'Akshaya Tritiya',
    month: 5,
    day: 1,
    season: 'Summer Auspicious Buying',
    demandDrivers: ['High-ticket purchases', 'Gifting', 'Appliances & jewellery', 'Traditional wear'],
    actionPlaybook: 'Offer tiered order-value incentives to lift average order value (AOV).',
  },
  {
    name: 'Raksha Bandhan',
    month: 8,
    day: 9,
    season: 'Monsoon Gifting',
    demandDrivers: ['Gift hampers', 'Sweets & chocolates', 'Apparel & accessories'],
    actionPlaybook: 'Feature curated gift combos at checkout with fast GPay/Paytm QR billing.',
  },
  {
    name: 'Onam',
    month: 9,
    day: 5,
    season: 'Harvest Festival',
    demandDrivers: ['Feast groceries', 'Ethnic textiles', 'Home decor & appliances'],
    actionPlaybook: 'Prepare pre-order festival kits and optimize afternoon staffing for peak footfall.',
  },
  {
    name: 'Ganesh Chaturthi',
    month: 9,
    day: 14,
    season: 'Festive Kickoff',
    demandDrivers: ['Modaks & sweets', 'Puja decor', 'Catering & group supplies'],
    actionPlaybook: 'Run multi-day neighborhood loyalty offers across both Google Pay and Paytm buyers.',
  },
  {
    name: 'Navratri & Dussehra',
    month: 10,
    day: 12,
    season: 'Peak Festive Season',
    demandDrivers: ['Festive apparel', 'Fasting snacks', 'Electronics & home goods', 'Evening shopping surges'],
    actionPlaybook: 'Run 9-day rotating flash offers during slower afternoon windows to balance daily footfall.',
  },
  {
    name: 'Diwali & Dhanteras',
    month: 11,
    day: 8,
    season: 'Peak Annual Retail Surge',
    demandDrivers: ['Lights & decor', 'Sweet hampers', 'Apparel & electronics', 'Bulk corporate & family gifting'],
    actionPlaybook: 'Pre-stock top-selling SKUs 10 days early, reserve supplier float, and trigger repeat-customer UPI offers.',
  },
  {
    name: 'Karthika Deepam & Wedding Season',
    month: 11,
    day: 25,
    season: 'Peak Indian Wedding & Winter Season',
    demandDrivers: ['Ethnic wear & tailoring', 'Catering & groceries', 'Gifting & hospitality', 'Weekend evening surges'],
    actionPlaybook: 'Promote bulk/family wedding packages and lock in vendor restock cycles ahead of weekend spikes.',
  },
  {
    name: 'Christmas & New Year Eve',
    month: 12,
    day: 25,
    season: 'Year-End Celebration',
    demandDrivers: ['Bakery & dining', 'Party supplies', 'Winter wear & gifting'],
    actionPlaybook: 'Introduce weekend & late-evening combo pricing to capture year-end discretionary spend.',
  },
];

export function getUpcomingFestivals(referenceDateStr, limit = 3) {
  const ref = referenceDateStr ? new Date(`${referenceDateStr}T00:00:00`) : new Date();
  const safeRef = Number.isNaN(ref.getTime()) ? new Date() : ref;
  const refYear = safeRef.getFullYear();

  const scored = INDIAN_FESTIVALS.map((fest) => {
    let target = new Date(refYear, fest.month - 1, fest.day);
    let diffDays = Math.ceil((target.getTime() - safeRef.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < -3) {
      target = new Date(refYear + 1, fest.month - 1, fest.day);
      diffDays = Math.ceil((target.getTime() - safeRef.getTime()) / (1000 * 60 * 60 * 24));
    }
    return {
      ...fest,
      daysAway: Math.max(0, diffDays),
      targetDateLabel: target.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    };
  });

  scored.sort((a, b) => a.daysAway - b.daysAway);
  return scored.slice(0, limit);
}
