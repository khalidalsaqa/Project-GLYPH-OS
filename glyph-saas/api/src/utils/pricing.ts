export const PRICING_TIERS = {
  free: {
    name: 'Free',
    price: 0,
    stripePriceId: null,
    features: {
      aiMessagesPerDay: 20,
      maxFlashcards: 100,
      maxDocuments: 5,
      maxStorageMB: 100,
      basicAnalytics: true,
      advancedAnalytics: false,
      knowledgeGraph: false,
      smartScheduling: false,
      priorityProcessing: false,
      exportTools: false,
      multiDeviceSync: false,
      apiAccess: false,
    },
  },
  pro: {
    name: 'Pro',
    price: 12.99, // monthly
    yearlyPrice: 9.99, // per month, billed annually
    stripeMonthlyPriceId: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || 'price_pro_monthly',
    stripeYearlyPriceId: process.env.STRIPE_PRO_YEARLY_PRICE_ID || 'price_pro_yearly',
    features: {
      aiMessagesPerDay: -1, // unlimited
      maxFlashcards: -1, // unlimited
      maxDocuments: 100,
      maxStorageMB: 10240, // 10 GB
      basicAnalytics: true,
      advancedAnalytics: true,
      knowledgeGraph: true,
      smartScheduling: true,
      priorityProcessing: true,
      exportTools: true,
      multiDeviceSync: true,
      apiAccess: true,
    },
  },
  team: {
    name: 'Team',
    price: 29.99, // per user/month
    stripeMonthlyPriceId: process.env.STRIPE_TEAM_MONTHLY_PRICE_ID || 'price_team_monthly',
    stripeYearlyPriceId: process.env.STRIPE_TEAM_YEARLY_PRICE_ID || 'price_team_yearly',
    minSeats: 5,
    features: {
      aiMessagesPerDay: -1, // unlimited
      maxFlashcards: -1, // unlimited
      maxDocuments: 500,
      maxStorageMB: 51200, // 50 GB
      basicAnalytics: true,
      advancedAnalytics: true,
      knowledgeGraph: true,
      smartScheduling: true,
      priorityProcessing: true,
      exportTools: true,
      multiDeviceSync: true,
      apiAccess: true,
      classroomDashboard: true,
      assignmentDistribution: true,
      teacherAnalytics: true,
      studentProgressTracking: true,
      bulkAccounts: true,
      adminControls: true,
      dedicatedSupport: true,
    },
  },
} as const;

export type TierName = keyof typeof PRICING_TIERS;
export type TierFeatures = typeof PRICING_TIERS[TierName]['features'];

export function getTierFeatures(tier: TierName): TierFeatures {
  return PRICING_TIERS[tier].features;
}

export function checkFeatureLimit(
  tier: TierName,
  feature: keyof TierFeatures,
  currentValue: number
): boolean {
  const limit = PRICING_TIERS[tier].features[feature] as number;
  
  // -1 means unlimited
  if (limit === -1) {
    return true;
  }
  
  return currentValue < limit;
}
