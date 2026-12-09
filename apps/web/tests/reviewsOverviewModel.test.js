import {
  kpiTrends,
  monthAxis,
  monthlyKpis,
  newReviewsOf,
  previousMonth,
} from "@/features/reviews/utils/overview-model";

function metric(storeId, month, over = {}) {
  return {
    id: 1,
    storeId,
    storeName: storeId,
    month,
    startTotal: null,
    endTotal: 100,
    netGrowth: null,
    newReviewsByDate: 5,
    growthRate: null,
    avgRatingEnd: 4.5,
    ratingDelta: null,
    dataQuality: null,
    anomalyNote: null,
    startSnapshotDate: null,
    endSnapshotDate: null,
    ...over,
  };
}

function card(storeId, month, over = {}) {
  return {
    id: 1,
    storeId,
    storeName: storeId,
    month,
    cycleLabel: null,
    reviewTarget: 20,
    newReviews: 10,
    negativeCount: 1,
    completionRate: 0.5,
    negativeRate: 0.1,
    reviewPenalty: null,
    targetBonus: null,
    googleScore: null,
    caseCount: null,
    caseScore: 0,
    totalScore: 0,
    scoreNote: null,
    ...over,
  };
}

describe("reviews overview model", () => {
  it("aggregates network KPIs for a month", () => {
    const kpis = monthlyKpis(
      "2026-11",
      [
        metric("A", "2026-11", { endTotal: 300, avgRatingEnd: 5 }),
        metric("B", "2026-11", { endTotal: 100, avgRatingEnd: 4 }),
      ],
      [
        card("A", "2026-11", {
          newReviews: 30,
          reviewTarget: 20,
          completionRate: 1.5,
          negativeCount: 3,
        }),
        card("B", "2026-11", {
          newReviews: 10,
          reviewTarget: 20,
          completionRate: 0.5,
          negativeCount: 1,
        }),
      ],
    );

    expect(kpis.totalReviews).toBe(400);
    expect(kpis.newReviews).toBe(40);
    expect(kpis.completionRate).toBe(1);
    expect(kpis.negativeRate).toBeCloseTo(0.1);
    expect(kpis.averageRating).toBeCloseTo(4.75);
    expect(kpis.onTargetStores).toBe(1);
    expect(kpis.scoredStores).toBe(2);
  });

  it("falls back to metric counts when no scorecard exists", () => {
    expect(
      newReviewsOf("A", "2026-10", [metric("A", "2026-10", { newReviewsByDate: 7 })], []),
    ).toBe(7);
    expect(monthlyKpis("2026-10", [metric("A", "2026-10")], []).completionRate).toBeNull();
  });

  it("builds a bounded, sorted month axis and finds the previous month", () => {
    const metrics = ["2026-09", "2026-11", "2026-10"].map((month) => metric("A", month));
    expect(monthAxis(metrics, [])).toEqual(["2026-09", "2026-10", "2026-11"]);
    expect(previousMonth("2026-11", ["2026-11", "2026-10"])).toBe("2026-10");
    expect(previousMonth("2026-09", ["2026-09"])).toBeUndefined();
  });

  it("trends stop at the selected month", () => {
    const metrics = ["2026-09", "2026-10", "2026-11"].map((month, i) =>
      metric("A", month, { endTotal: 100 + i }),
    );
    expect(
      kpiTrends(["2026-09", "2026-10", "2026-11"], metrics, [], "2026-10").totalReviews,
    ).toEqual([100, 101]);
  });
});
