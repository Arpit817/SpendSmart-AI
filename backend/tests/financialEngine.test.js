const test = require("node:test");
const assert = require("node:assert/strict");
const {
  runFinancialAnalysis,
  getTotalExpenses,
  predictFinancialHealth,
  getSavingsForecast,
} = require("../src/services/financialEngine");

test("getTotalExpenses sums all expense categories and handles missing keys", () => {
  assert.equal(getTotalExpenses({}), 0);
  assert.equal(
    getTotalExpenses({ rent: 15000, food: 8000, emi: 5000 }),
    28000
  );
});

test("runFinancialAnalysis classifies a balanced profile as safe", () => {
  const report = runFinancialAnalysis(
    80000,
    { rent: 20000, food: 8000, travel: 3000, shopping: 4000, bills: 3000, emi: 5000, others: 2000 },
    { targetAmount: 200000, targetMonths: 12 }
  );

  assert.equal(report.totalExpenses, 45000);
  assert.equal(report.monthlySavings, 35000);
  assert.equal(report.status, "safe");
  assert.equal(report.emiRisk, "safe");
  assert.equal(report.mlPrediction, "Safe");
  assert.equal(report.emergencyFundRequired, 45000 * 6);
  assert.equal(report.monthsToEmergencyFund, Math.ceil((45000 * 6) / 35000));
  assert.equal(report.savingsGoalOnTrack, true);
});

test("runFinancialAnalysis flags warning when spending >= 80% and critical when >= 100%", () => {
  const warnReport = runFinancialAnalysis(50000, { rent: 30000, food: 12000 });
  assert.equal(warnReport.status, "warning");

  const critReport = runFinancialAnalysis(40000, { rent: 30000, food: 12000 });
  assert.equal(critReport.status, "critical");
  assert.equal(critReport.monthsToEmergencyFund, null);
});

test("runFinancialAnalysis classifies EMI risk thresholds accurately", () => {
  const caution = runFinancialAnalysis(100000, { emi: 30000 });
  assert.equal(caution.emiRisk, "caution");

  const risky = runFinancialAnalysis(100000, { emi: 40000 });
  assert.equal(risky.emiRisk, "risky");
});

test("predictFinancialHealth handles zero-income edge case safely", () => {
  const res = predictFinancialHealth(0, { rent: 5000 });
  assert.equal(res.mlPrediction, "Risky");
  assert.equal(res.mlConfidence, 95);
});

test("getSavingsForecast returns 6 non-negative monthly projections", () => {
  const forecast = getSavingsForecast(60000, 35000);
  assert.equal(forecast.length, 6);
  assert.ok(forecast.every((v) => typeof v === "number" && v >= 0));
  assert.ok(forecast[5] > forecast[0]);
});
