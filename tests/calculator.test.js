(function (root) {
  'use strict';

  var Calc =
    typeof require === 'function' && typeof module === 'object'
      ? require('../www/js/calculator.js')
      : root.GoldCalculator;

  var passed = 0;
  var failed = 0;
  var failures = [];

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message || 'Assertion failed');
    }
  }

  function assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(
        (message ? message + ': ' : '') +
          'expected ' +
          JSON.stringify(expected) +
          ', got ' +
          JSON.stringify(actual)
      );
    }
  }

  function assertApprox(actual, expected, epsilon, message) {
    var eps = epsilon === undefined ? 1e-6 : epsilon;
    if (typeof actual !== 'number' || !isFinite(actual) || Math.abs(actual - expected) > eps) {
      throw new Error(
        (message ? message + ': ' : '') +
          'expected ~' +
          expected +
          ', got ' +
          actual
      );
    }
  }

  function test(name, fn) {
    try {
      fn();
      passed += 1;
      if (typeof console !== 'undefined') {
        console.log('PASS: ' + name);
      }
    } catch (err) {
      failed += 1;
      failures.push({ name: name, error: err && err.message ? err.message : String(err) });
      if (typeof console !== 'undefined') {
        console.error('FAIL: ' + name + ' -> ' + (err && err.message ? err.message : err));
      }
    }
  }

  // Formatting tests
  test('formats Indian currency with 2 decimals', function () {
    assertEqual(Calc.formatINR(129986), '₹ 1,29,986.00');
    assertEqual(Calc.formatINR(0), '₹ 0.00');
    assertEqual(Calc.formatINR(-0), '₹ 0.00');
    assertEqual(Calc.formatINR(-500.5), '-₹ 500.50');
  });

  // Tab 1: Rate -> Price
  test('Tab 1: standard rate to final price calculation', function () {
    var res = Calc.calculateRateToPrice({ rate: '7000', weight: '10', wastage: '12', gst: '3' });
    assertEqual(res.status, 'ok');
    assertApprox(res.goldValue, 70000);
    assertApprox(res.wastageValue, 8400);
    assertApprox(res.subtotal, 78400);
    assertApprox(res.gstAmount, 2352);
    assertApprox(res.finalRate, 80752);
  });

  test('Tab 1: zero wastage (empty and 0)', function () {
    var rEmpty = Calc.calculateRateToPrice({ rate: '7000', weight: '10', wastage: '', gst: '3' });
    var rZero = Calc.calculateRateToPrice({ rate: '7000', weight: '10', wastage: '0', gst: '3' });
    assertEqual(rEmpty.status, 'ok');
    assertApprox(rEmpty.wastageValue, 0);
    assertApprox(rEmpty.subtotal, 70000);
    assertApprox(rEmpty.gstAmount, 2100);
    assertApprox(rEmpty.finalRate, 72100);
    assertApprox(rZero.finalRate, 72100);
  });

  test('Tab 1: GST of 0%', function () {
    var res = Calc.calculateRateToPrice({ rate: '7000', weight: '10', wastage: '10', gst: '0' });
    assertEqual(res.status, 'ok');
    assertApprox(res.subtotal, 77000);
    assertApprox(res.gstAmount, 0);
    assertApprox(res.finalRate, 77000);
  });

  test('Tab 1: handles empty, negative, and invalid inputs gracefully', function () {
    assertEqual(Calc.calculateRateToPrice({ rate: '', weight: '10', wastage: '', gst: '3' }).status, 'incomplete');
    assertEqual(Calc.calculateRateToPrice({ rate: '-100', weight: '10', wastage: '', gst: '3' }).status, 'invalid');
    assertEqual(Calc.calculateRateToPrice({ rate: 'abc', weight: '10', wastage: '-5', gst: '3' }).status, 'invalid');
    assertEqual(Calc.calculateRateToPrice({ rate: '7000', weight: '0', wastage: '', gst: '3' }).status, 'invalid');
  });

  // Tab 2: Final Price -> Wastage %
  test('Tab 2: standard final price to wastage %', function () {
    var res = Calc.calculatePriceToWastage({ rate: '7000', weight: '10', finalPrice: '80752', gst: '3' });
    assertEqual(res.status, 'ok');
    assertEqual(res.isZeroRounded, false);
    assertApprox(res.subtotal, 78400);
    assertApprox(res.gstAmount, 2352);
    assertApprox(res.goldValue, 70000);
    assertApprox(res.wastageValue, 8400);
    assertApprox(res.wastagePct, 12);
  });

  test('Tab 2: rounded price within +/- ₹1 treated as zero wastage', function () {
    var rAbove = Calc.calculatePriceToWastage({ rate: '7000', weight: '10', finalPrice: '72100.50', gst: '3' });
    assertEqual(rAbove.status, 'ok');
    assertEqual(rAbove.isZeroRounded, true);
    assertEqual(rAbove.wastageValue, 0);
    assertEqual(rAbove.wastagePct, 0);

    var rBelow = Calc.calculatePriceToWastage({ rate: '7000', weight: '10', finalPrice: '72099.50', gst: '3' });
    assertEqual(rBelow.status, 'ok');
    assertEqual(rBelow.isZeroRounded, true);
    assertEqual(rBelow.wastageValue, 0);
    assertEqual(rBelow.wastagePct, 0);
  });

  test('Tab 2: final price lower than gold value + GST by > ₹1 shows warning', function () {
    var res = Calc.calculatePriceToWastage({ rate: '7000', weight: '10', finalPrice: '70000', gst: '3' });
    assertEqual(res.status, 'warning');
    assert(typeof res.warning === 'string' && res.warning.length > 0, 'warning message expected');
  });

  test('Tab 2: GST of 0%', function () {
    var res = Calc.calculatePriceToWastage({ rate: '7000', weight: '10', finalPrice: '77000', gst: '0' });
    assertEqual(res.status, 'ok');
    assertApprox(res.subtotal, 77000);
    assertApprox(res.gstAmount, 0);
    assertApprox(res.wastageValue, 7000);
    assertApprox(res.wastagePct, 10);
  });

  // Tab 3: Profit / Loss
  test('Tab 3: profit case', function () {
    var res = Calc.calculateProfitLoss({ todayRate: '7500', weight: '10', purchasedValue: '65000' });
    assertEqual(res.status, 'ok');
    assertEqual(res.outcome, 'profit');
    assertApprox(res.goldValueToday, 75000);
    assertApprox(res.profitOrLoss, 10000);
    assertApprox(res.profitOrLossPct, (10000 / 65000) * 100);
    assertApprox(res.breakEvenRate, 6500);
  });

  test('Tab 3: loss case', function () {
    var res = Calc.calculateProfitLoss({ todayRate: '6000', weight: '10', purchasedValue: '65000' });
    assertEqual(res.status, 'ok');
    assertEqual(res.outcome, 'loss');
    assertApprox(res.goldValueToday, 60000);
    assertApprox(res.profitOrLoss, -5000);
    assertApprox(res.profitOrLossPct, (-5000 / 65000) * 100);
    assertApprox(res.breakEvenRate, 6500);
  });

  test('Tab 3: break-even (no profit or loss) case', function () {
    var res = Calc.calculateProfitLoss({ todayRate: '6500', weight: '10', purchasedValue: '65000' });
    assertEqual(res.status, 'ok');
    assertEqual(res.outcome, 'neutral');
    assertEqual(res.profitOrLoss, 0);
    assertEqual(res.profitOrLossPct, 0);
    assertApprox(res.breakEvenRate, 6500);
  });

  // Tab 4: Gold Rate per Gram at Purchase
  test('Tab 4: standard gold rate at purchase', function () {
    var res = Calc.calculatePurchaseRate({ weight: '10', finalPrice: '80752', gst: '3', wastage: '12' });
    assertEqual(res.status, 'ok');
    assertApprox(res.subtotal, 78400);
    assertApprox(res.gstRemoved, 2352);
    assertApprox(res.goldValue, 70000);
    assertApprox(res.wastageRemoved, 8400);
    assertApprox(res.goldRatePerGram, 7000);
  });

  test('Tab 4: zero wastage (empty and 0)', function () {
    var rEmpty = Calc.calculatePurchaseRate({ weight: '10', finalPrice: '72100', gst: '3', wastage: '' });
    var rZero = Calc.calculatePurchaseRate({ weight: '10', finalPrice: '72100', gst: '3', wastage: '0' });
    assertEqual(rEmpty.status, 'ok');
    assertApprox(rEmpty.wastageRemoved, 0);
    assertApprox(rEmpty.goldRatePerGram, 7000);
    assertApprox(rZero.goldRatePerGram, 7000);
  });

  test('Tab 4: GST of 0%', function () {
    var res = Calc.calculatePurchaseRate({ weight: '10', finalPrice: '77000', gst: '0', wastage: '10' });
    assertEqual(res.status, 'ok');
    assertApprox(res.gstRemoved, 0);
    assertApprox(res.subtotal, 77000);
    assertApprox(res.wastageRemoved, 7000);
    assertApprox(res.goldValue, 70000);
    assertApprox(res.goldRatePerGram, 7000);
  });

  var summary = { passed: passed, failed: failed, failures: failures };
  if (typeof globalThis !== 'undefined') {
    globalThis.__TEST_RESULTS__ = summary;
  }

  if (typeof console !== 'undefined') {
    console.log('\nTotal: ' + (passed + failed) + ', Passed: ' + passed + ', Failed: ' + failed);
  }

  if (typeof process !== 'undefined' && process.exit && failed > 0) {
    process.exit(1);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
