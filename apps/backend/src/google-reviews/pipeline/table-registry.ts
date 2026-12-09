// The eight tables n8n used to read and write in Lark Base, described with
// their Lark field names so the pipeline client stays a drop-in replacement.
// Lark dates travel as epoch milliseconds; multi-selects as string arrays.

export type FieldType =
  | 'text'
  | 'int'
  | 'float'
  | 'bool'
  | 'datetime'
  | 'date'
  | 'multi';

export type FieldDef = {
  /** Prisma model property. */
  column: string;
  type: FieldType;
};

export type TableDef = {
  /** Prisma client delegate name. */
  model:
    | 'googleReviewStore'
    | 'googleReview'
    | 'googleReviewDaily'
    | 'googleReviewSnapshot'
    | 'googleReviewMonthlyMetric'
    | 'googleStoreScorecard'
    | 'googleAiReport';
  /** Business key, unique per table. */
  keyField: string;
  fields: Record<string, FieldDef>;
};

const f = (column: string, type: FieldType): FieldDef => ({ column, type });

export const PIPELINE_TABLES: Record<string, TableDef> = {
  stores: {
    model: 'googleReviewStore',
    keyField: 'store_id',
    fields: {
      store_id: f('storeId', 'text'),
      store_name: f('storeName', 'text'),
      region: f('region', 'text'),
      google_maps_url: f('googleMapsUrl', 'text'),
      gbp_location_id: f('gbpLocationId', 'text'),
      place_id: f('placeId', 'text'),
      collection_mode: f('collectionMode', 'text'),
      is_active: f('isActive', 'bool'),
      monthly_review_target: f('monthlyReviewTarget', 'int'),
      last_sync_at: f('lastSyncAt', 'datetime'),
      last_sync_status: f('lastSyncStatus', 'text'),
    },
  },
  review_records: {
    model: 'googleReview',
    keyField: 'review_key',
    fields: {
      review_key: f('reviewKey', 'text'),
      store_id: f('storeId', 'text'),
      store_name: f('storeName', 'text'),
      google_review_id: f('googleReviewId', 'text'),
      rating: f('rating', 'int'),
      created_at: f('reviewCreatedAt', 'datetime'),
      cycle_label: f('cycleLabel', 'text'),
      updated_at: f('reviewUpdatedAt', 'datetime'),
      created_at_approx: f('createdAtApprox', 'bool'),
      first_seen_at: f('firstSeenAt', 'datetime'),
      review_text: f('reviewText', 'text'),
      has_reply: f('hasReply', 'bool'),
      reply_text: f('replyText', 'text'),
      reply_updated_at: f('replyUpdatedAt', 'datetime'),
      reply_status: f('replyStatus', 'text'),
      reply_request_text: f('replyRequestText', 'text'),
      reply_requested_at: f('replyRequestedAt', 'datetime'),
      reply_error: f('replyError', 'text'),
      source: f('source', 'text'),
      last_seen_at: f('lastSeenAt', 'datetime'),
      classification: f('classification', 'multi'),
      ai_reason: f('aiReason', 'text'),
      SERVICE: f('catService', 'int'),
      AMBIANCE: f('catAmbiance', 'int'),
      QUALITE: f('catQualite', 'int'),
      HYGIENE: f('catHygiene', 'int'),
      SECURITE_ALIMENTAIRE: f('catSecuriteAlimentaire', 'int'),
      INDISPONIBLE: f('catIndisponible', 'int'),
      status: f('status', 'text'),
      manager_note: f('managerNote', 'text'),
      product: f('product', 'text'),
      reviewer_categories: f('reviewerCategories', 'multi'),
      feedback_note: f('feedbackNote', 'text'),
    },
  },
  review_daily: {
    model: 'googleReviewDaily',
    keyField: 'daily_key',
    fields: {
      daily_key: f('dailyKey', 'text'),
      store_id: f('storeId', 'text'),
      review_date: f('reviewDate', 'date'),
      total_count: f('totalCount', 'int'),
      negative_count: f('negativeCount', 'int'),
      updated_at: f('syncedAt', 'datetime'),
    },
  },
  snapshots: {
    model: 'googleReviewSnapshot',
    keyField: 'snapshot_key',
    fields: {
      snapshot_key: f('snapshotKey', 'text'),
      store_id: f('storeId', 'text'),
      observed_date: f('observedDate', 'date'),
      review_total: f('reviewTotal', 'int'),
      average_rating: f('averageRating', 'float'),
      source: f('source', 'text'),
      captured_by: f('capturedBy', 'text'),
      evidence_url: f('evidenceUrl', 'text'),
      capture_status: f('captureStatus', 'text'),
    },
  },
  monthly_metrics: {
    model: 'googleReviewMonthlyMetric',
    keyField: 'month_key',
    fields: {
      month_key: f('monthKey', 'text'),
      store_id: f('storeId', 'text'),
      month: f('month', 'text'),
      start_total: f('startTotal', 'int'),
      end_total: f('endTotal', 'int'),
      net_growth: f('netGrowth', 'int'),
      new_reviews_by_date: f('newReviewsByDate', 'int'),
      growth_rate: f('growthRate', 'float'),
      avg_rating_end: f('avgRatingEnd', 'float'),
      rating_delta: f('ratingDelta', 'float'),
      review_per_1000_orders: f('reviewPer1000Orders', 'float'),
      data_quality: f('dataQuality', 'text'),
      anomaly_note: f('anomalyNote', 'text'),
      start_snapshot_date: f('startSnapshotDate', 'date'),
      end_snapshot_date: f('endSnapshotDate', 'date'),
      computed_at: f('computedAt', 'datetime'),
    },
  },
  store_scorecard: {
    model: 'googleStoreScorecard',
    keyField: 'score_key',
    fields: {
      score_key: f('scoreKey', 'text'),
      store_id: f('storeId', 'text'),
      store_name: f('storeName', 'text'),
      month: f('month', 'text'),
      cycle_label: f('cycleLabel', 'text'),
      review_target: f('reviewTarget', 'int'),
      new_reviews: f('newReviews', 'int'),
      negative_count: f('negativeCount', 'int'),
      completion_rate: f('completionRate', 'float'),
      completion_met: f('completionMet', 'float'),
      completion_mid: f('completionMid', 'float'),
      completion_low: f('completionLow', 'float'),
      negative_rate: f('negativeRate', 'float'),
      review_penalty: f('reviewPenalty', 'float'),
      target_bonus: f('targetBonus', 'float'),
      google_score: f('googleScore', 'float'),
      case_count: f('caseCount', 'int'),
      score_note: f('scoreNote', 'text'),
      computed_at: f('computedAt', 'datetime'),
    },
  },
  ai_reports: {
    model: 'googleAiReport',
    keyField: 'report_key',
    fields: {
      report_key: f('reportKey', 'text'),
      store_id: f('storeId', 'text'),
      store_name: f('storeName', 'text'),
      recap: f('recap', 'text'),
      negative_reviews: f('negativeReviews', 'text'),
      month: f('month', 'text'),
      cycle_label: f('cycleLabel', 'text'),
      summary: f('summary', 'text'),
      positive_topics: f('positiveTopics', 'text'),
      negative_topics: f('negativeTopics', 'text'),
      verified_facts: f('verifiedFacts', 'text'),
      hypotheses: f('hypotheses', 'text'),
      evidence_refs: f('evidenceRefs', 'text'),
      recommendations: f('recommendations', 'text'),
      confidence: f('confidence', 'text'),
      status: f('status', 'text'),
      reviewed_at: f('reviewedAt', 'date'),
    },
  },
};

export function getTableDef(name: string): TableDef | undefined {
  return Object.prototype.hasOwnProperty.call(PIPELINE_TABLES, name)
    ? PIPELINE_TABLES[name]
    : undefined;
}
