import { RawRow } from '../types/analytics';

export interface SampleDatasetDescriptor {
  id: string;
  buttonLabel: string;
  title: string;
  fileName: string;
  domain: string;
  description: string;
  rowCountLabel: string;
  columnCountLabel: string;
  generateRows: () => RawRow[];
}

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function generateCustomerChurnRows(): RawRow[] {
  const rand = createRng(20260412);
  const regions = ['Northeast', 'Midwest', 'West Coast', 'Southeast', 'Southwest'];
  const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum'];
  const channels = ['Mobile App', 'Web Store', 'In-Store', 'Omnichannel'];
  const paymentMethods = ['Credit Card', 'Auto-Debit', 'Digital Wallet', 'Invoice'];
  const notesPool = [
    'Frequent weekend shopper; responds well to loyalty discounts.',
    'Opened two shipping delay tickets during Q3 peak season.',
    'Upgraded membership tier after annual promotion.',
    'Price-sensitive buyer; mainly purchases clearance items.',
    'High basket value on seasonal homeware drops.',
    'Requested return fee waiver via customer support chat.',
    'Switched primary checkout channel from web to mobile app.',
    'Long-tenure account with consistent bi-weekly reorder cadence.',
    'Reported checkout friction with gift card redemption.',
    'Engaged with email replenishment reminders consistently.',
  ];

  const rows: RawRow[] = [];
  const totalUnique = 196;

  for (let i = 1; i <= totalUnique; i++) {
    const customerId = `CUST-${String(10000 + i)}`;
    const tenureMonths = Math.max(1, Math.round(rand() * 72));
    const tierIdx =
      tenureMonths > 48
        ? rand() < 0.65
          ? 3
          : 2
        : tenureMonths > 24
          ? rand() < 0.55
            ? 2
            : 1
          : rand() < 0.65
            ? 0
            : 1;
    const loyaltyTier = tiers[tierIdx];

    let monthlySpend = Number(
      (28 + Math.pow(rand(), 2.2) * 340 + tierIdx * 35).toFixed(2)
    );
    if (i === 19 || i === 84 || i === 147) {
      monthlySpend = Number((1450 + rand() * 820).toFixed(2));
    }

    const supportTickets90d =
      rand() < 0.52
        ? 0
        : rand() < 0.78
          ? 1
          : rand() < 0.92
            ? 2 + Math.floor(rand() * 3)
            : 6 + Math.floor(rand() * 4);
    const daysSinceLastOrder = Math.max(
      1,
      Math.round(Math.pow(rand(), 1.6) * 140)
    );
    const emailOpenRate = Number(
      Math.min(1, Math.max(0, 0.12 + rand() * 0.78)).toFixed(2)
    );
    const discountUsagePct = Number((rand() * 65).toFixed(1));
    const autoRenew = rand() < (tierIdx >= 2 ? 0.72 : 0.42);

    const churnScore =
      (daysSinceLastOrder > 65 ? 0.34 : 0) +
      (supportTickets90d >= 3 ? 0.32 : 0) +
      (tenureMonths < 12 ? 0.18 : -0.08) +
      (!autoRenew ? 0.14 : -0.1) +
      (emailOpenRate < 0.25 ? 0.12 : 0) +
      (rand() - 0.5) * 0.35;
    const churned = churnScore > 0.42 ? 'Yes' : 'No';

    const signupDate = new Date(2026, 2, 15);
    signupDate.setMonth(signupDate.getMonth() - tenureMonths);
    const signupDateStr = signupDate.toISOString().slice(0, 10);

    const missingSpend = rand() < 0.055;
    const missingOpenRate = rand() < 0.12;
    const missingChannel = rand() < 0.04;
    const missingNote = rand() < 0.18;

    rows.push({
      customer_id: customerId,
      signup_date: signupDateStr,
      region: regions[Math.floor(rand() * regions.length)],
      loyalty_tier: loyaltyTier,
      primary_channel: missingChannel
        ? ''
        : channels[Math.floor(rand() * channels.length)],
      payment_method:
        paymentMethods[Math.floor(rand() * paymentMethods.length)],
      tenure_months: tenureMonths,
      monthly_spend_usd: missingSpend ? '' : monthlySpend,
      days_since_last_order: daysSinceLastOrder,
      support_tickets_90d: supportTickets90d,
      email_open_rate: missingOpenRate ? '' : emailOpenRate,
      discount_usage_pct: discountUsagePct,
      auto_renew_enabled: autoRenew ? 'Yes' : 'No',
      account_notes: missingNote
        ? ''
        : notesPool[Math.floor(rand() * notesPool.length)],
      churned,
    });
  }

  // Intentional duplicate rows
  rows.push({ ...rows[11] });
  rows.push({ ...rows[43] });
  rows.push({ ...rows[98] });
  rows.push({ ...rows[151] });

  return rows;
}

function generateSalesForecastingRows(): RawRow[] {
  const rand = createRng(8842107);
  const regions = ['North America', 'Europe', 'Asia-Pacific', 'Latin America'];
  const categories = ['Home Appliances', 'Consumer Electronics', 'Smart Accessories', 'Office Gear'];
  const campaignTypes = ['None', 'Paid Search', 'Social Video', 'Seasonal Bundle', 'Email Blast'];

  const rows: RawRow[] = [];
  const startDate = new Date(2025, 0, 6); // Weekly sales snapshots across ~180 rows

  for (let i = 0; i < 180; i++) {
    const weekDate = new Date(startDate);
    weekDate.setDate(startDate.getDate() + Math.floor(i / 2) * 7);
    const dateStr = weekDate.toISOString().slice(0, 10);
    const month = weekDate.getMonth(); // 0..11

    const region = regions[i % regions.length];
    const category = categories[Math.floor(rand() * categories.length)];
    const promoActive = month === 10 || month === 11 || rand() < 0.28;
    const campaign = promoActive
      ? campaignTypes[1 + Math.floor(rand() * 4)]
      : 'None';

    const marketingSpend = Number(
      ((promoActive ? 2400 : 850) + rand() * 3200).toFixed(2)
    );
    const avgDiscountPct = promoActive ? Number((10 + rand() * 20).toFixed(1)) : 0;
    const websiteSessions = Math.round(
      4200 + marketingSpend * 1.45 + (promoActive ? 3100 : 0) + (rand() - 0.5) * 1800
    );
    const seasonalLift = month === 10 || month === 11 ? 1.38 : month === 0 ? 0.86 : 1.0;

    const avgUnitPrice =
      category === 'Consumer Electronics'
        ? 295
        : category === 'Home Appliances'
          ? 210
          : category === 'Office Gear'
            ? 145
            : 68;

    const unitsSold = Math.max(
      18,
      Math.round(
        (websiteSessions * 0.022 + marketingSpend * 0.015) *
          seasonalLift *
          (1 + avgDiscountPct * 0.012) *
          (0.85 + rand() * 0.3)
      )
    );

    let weeklyRevenue = Number(
      (unitsSold * avgUnitPrice * (1 - avgDiscountPct / 100)).toFixed(2)
    );
    // Intentional outlier spikes (Black Friday / wholesale bulk weeks)
    if (i === 44 || i === 129) {
      weeklyRevenue = Number((weeklyRevenue * 3.1).toFixed(2));
    }

    const stockoutRiskDays =
      unitsSold > 320 ? Math.floor(1 + rand() * 4) : rand() < 0.15 ? 1 : 0;
    const competitorPriceIndex = Number((0.92 + rand() * 0.18).toFixed(2));

    const missingSpend = rand() < 0.06;
    const missingCompIdx = rand() < 0.11;

    rows.push({
      week_start_date: dateStr,
      sales_region: region,
      product_category: category,
      marketing_campaign: campaign,
      promo_active: promoActive ? 'Yes' : 'No',
      marketing_spend_usd: missingSpend ? '' : marketingSpend,
      avg_discount_pct: avgDiscountPct,
      website_sessions: websiteSessions,
      competitor_price_index: missingCompIdx ? '' : competitorPriceIndex,
      stockout_days: stockoutRiskDays,
      units_sold: unitsSold,
      weekly_revenue_usd: weeklyRevenue,
    });
  }

  // Two accidental duplicate rows
  rows.push({ ...rows[15] });
  rows.push({ ...rows[92] });

  return rows;
}

export const SAMPLE_DATASETS: SampleDatasetDescriptor[] = [
  {
    id: 'customer-churn',
    buttonLabel: 'Sample 1: Customer Churn',
    title: 'Customer Churn & Retention',
    fileName: 'customer_churn_sample.csv',
    domain: 'Customer Retention',
    description:
      'Subscriber tenure, monthly spend, support tickets, email engagement, and churn status with missing values and duplicates.',
    rowCountLabel: '200 rows',
    columnCountLabel: '15 columns',
    generateRows: generateCustomerChurnRows,
  },
  {
    id: 'sales-forecasting',
    buttonLabel: 'Sample 2: Sales Forecasting',
    title: 'Weekly Sales Forecasting',
    fileName: 'sales_forecasting_sample.csv',
    domain: 'Revenue & Demand Planning',
    description:
      'Weekly regional sales, ad spend, promotional campaigns, web traffic, and revenue with seasonal surges and missing entries.',
    rowCountLabel: '182 rows',
    columnCountLabel: '12 columns',
    generateRows: generateSalesForecastingRows,
  },
];
