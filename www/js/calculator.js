(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GoldCalculator = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_GST = 3;

  function cleanZero(num) {
    if (num === 0 || Math.abs(num) < 1e-9) {
      return 0;
    }
    return num;
  }

  /**
   * Formats a monetary amount in Indian numbering style with 2 decimals, e.g. ₹ 1,29,986.00.
   */
  function formatINR(amount) {
    if (typeof amount !== 'number' || !isFinite(amount)) {
      return '₹ 0.00';
    }
    var safe = cleanZero(amount);
    var absFormatted = Math.abs(safe).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return (safe < 0 ? '-₹ ' : '₹ ') + absFormatted;
  }

  /**
   * Formats a percentage with 2 decimals, or "0 %" when effectively zero.
   */
  function formatPercent(value, forceExactZeroLabel) {
    if (typeof value !== 'number' || !isFinite(value)) {
      return '0 %';
    }
    var safe = cleanZero(value);
    if (forceExactZeroLabel && safe === 0) {
      return '0 %';
    }
    if (safe === 0) {
      return '0 %';
    }
    return safe.toFixed(2) + ' %';
  }

  /**
   * Formats weight in grams up to 3 decimal places without trailing zeros unless needed.
   */
  function formatGrams(weight) {
    if (typeof weight !== 'number' || !isFinite(weight)) {
      return '0 g';
    }
    var rounded = Number(weight.toFixed(3));
    return rounded.toLocaleString('en-IN', { maximumFractionDigits: 3 }) + ' g';
  }

  /**
   * Parses a required positive number (> 0).
   * Returns { status: 'empty' | 'invalid' | 'ok', value?: number }.
   */
  function parsePositive(raw) {
    if (raw === null || raw === undefined) {
      return { status: 'empty' };
    }
    var str = String(raw).trim();
    if (str === '') {
      return { status: 'empty' };
    }
    var cleaned = str.replace(/,/g, '');
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) {
      return { status: 'invalid' };
    }
    var num = Number(cleaned);
    if (!isFinite(num) || num <= 0) {
      return { status: 'invalid' };
    }
    return { status: 'ok', value: num };
  }

  /**
   * Parses an optional non-negative number (>= 0). Empty means 0.
   * Returns { status: 'invalid' | 'ok', value?: number }.
   */
  function parseNonNegativeOptional(raw) {
    if (raw === null || raw === undefined) {
      return { status: 'ok', value: 0 };
    }
    var str = String(raw).trim();
    if (str === '') {
      return { status: 'ok', value: 0 };
    }
    var cleaned = str.replace(/,/g, '');
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) {
      return { status: 'invalid' };
    }
    var num = Number(cleaned);
    if (!isFinite(num) || num < 0) {
      return { status: 'invalid' };
    }
    return { status: 'ok', value: cleanZero(num) };
  }

  /**
   * TAB 1: Rate -> Final Price
   */
  function calculateRateToPrice(inputs) {
    var rate = parsePositive(inputs.rate);
    var weight = parsePositive(inputs.weight);
    var wastage = parseNonNegativeOptional(inputs.wastage);
    var gst = parseNonNegativeOptional(inputs.gst);

    if (rate.status === 'invalid' || weight.status === 'invalid' || wastage.status === 'invalid' || gst.status === 'invalid') {
      return {
        status: 'invalid',
        hint: 'Please enter valid positive numbers for rate and weight, and non-negative percentages.',
      };
    }

    if (rate.status === 'empty' || weight.status === 'empty') {
      return {
        status: 'incomplete',
        hint: 'Enter the gold rate per gram and ornament weight to see the final jewelry price.',
      };
    }

    var goldValue = weight.value * rate.value;
    var wastageValue = (goldValue * wastage.value) / 100;
    var subtotal = goldValue + wastageValue;
    var gstAmount = (subtotal * gst.value) / 100;
    var finalRate = subtotal + gstAmount;

    return {
      status: 'ok',
      rate: rate.value,
      weight: weight.value,
      wastagePct: wastage.value,
      gstPct: gst.value,
      goldValue: cleanZero(goldValue),
      wastageValue: cleanZero(wastageValue),
      subtotal: cleanZero(subtotal),
      gstAmount: cleanZero(gstAmount),
      finalRate: cleanZero(finalRate),
    };
  }

  /**
   * TAB 2: Final Price -> Wastage %
   */
  function calculatePriceToWastage(inputs) {
    var rate = parsePositive(inputs.rate);
    var weight = parsePositive(inputs.weight);
    var finalPrice = parsePositive(inputs.finalPrice);
    var gst = parseNonNegativeOptional(inputs.gst);

    if (rate.status === 'invalid' || weight.status === 'invalid' || finalPrice.status === 'invalid' || gst.status === 'invalid') {
      return {
        status: 'invalid',
        hint: 'Please enter valid positive values for rate, weight, and final price, and a non-negative GST %.',
      };
    }

    if (rate.status === 'empty' || weight.status === 'empty' || finalPrice.status === 'empty') {
      return {
        status: 'incomplete',
        hint: 'Enter the gold rate, ornament weight, and final price paid to find the wastage %.',
      };
    }

    var subtotal = finalPrice.value / (1 + gst.value / 100);
    var gstAmount = finalPrice.value - subtotal;
    var goldValue = weight.value * rate.value;
    var rawWastageValue = subtotal - goldValue;

    if (rawWastageValue < -1) {
      return {
        status: 'warning',
        warning:
          'The final price is lower than the gold value plus GST (' +
          formatINR(goldValue * (1 + gst.value / 100)) +
          '). Please check your inputs.',
        finalPrice: finalPrice.value,
        goldValue: cleanZero(goldValue),
        subtotal: cleanZero(subtotal),
        gstAmount: cleanZero(gstAmount),
        wastageValue: cleanZero(rawWastageValue),
        wastagePct: (rawWastageValue / goldValue) * 100,
      };
    }

    var isZeroRounded = Math.abs(rawWastageValue) < 1;
    var wastageValue = isZeroRounded ? 0 : cleanZero(rawWastageValue);
    var wastagePct = isZeroRounded ? 0 : cleanZero((wastageValue / goldValue) * 100);

    return {
      status: 'ok',
      rate: rate.value,
      weight: weight.value,
      finalPrice: finalPrice.value,
      gstPct: gst.value,
      subtotal: cleanZero(subtotal),
      gstAmount: cleanZero(gstAmount),
      goldValue: cleanZero(goldValue),
      wastageValue: wastageValue,
      wastagePct: wastagePct,
      isZeroRounded: isZeroRounded,
    };
  }

  /**
   * TAB 3: Profit / Loss
   */
  function calculateProfitLoss(inputs) {
    var todayRate = parsePositive(inputs.todayRate);
    var weight = parsePositive(inputs.weight);
    var purchasedValue = parsePositive(inputs.purchasedValue);

    if (todayRate.status === 'invalid' || weight.status === 'invalid' || purchasedValue.status === 'invalid') {
      return {
        status: 'invalid',
        hint: "Please enter valid positive numbers for today's gold rate, weight, and purchased value.",
      };
    }

    if (todayRate.status === 'empty' || weight.status === 'empty' || purchasedValue.status === 'empty') {
      return {
        status: 'incomplete',
        hint: "Enter today's gold rate, ornament weight, and total purchase price to see profit or loss.",
      };
    }

    var goldValueToday = weight.value * todayRate.value;
    var rawDiff = goldValueToday - purchasedValue.value;
    var isEqual = Math.abs(rawDiff) < 0.005;
    var profitOrLoss = isEqual ? 0 : cleanZero(rawDiff);
    var profitOrLossPct = isEqual ? 0 : cleanZero((profitOrLoss / purchasedValue.value) * 100);
    var breakEvenRate = purchasedValue.value / weight.value;

    var outcome = 'neutral';
    if (!isEqual) {
      outcome = profitOrLoss > 0 ? 'profit' : 'loss';
    }

    return {
      status: 'ok',
      outcome: outcome,
      todayRate: todayRate.value,
      weight: weight.value,
      purchasedValue: purchasedValue.value,
      goldValueToday: cleanZero(goldValueToday),
      profitOrLoss: profitOrLoss,
      profitOrLossPct: profitOrLossPct,
      breakEvenRate: cleanZero(breakEvenRate),
    };
  }

  /**
   * TAB 4: Gold Rate per Gram at Purchase
   */
  function calculatePurchaseRate(inputs) {
    var weight = parsePositive(inputs.weight);
    var finalPrice = parsePositive(inputs.finalPrice);
    var gst = parseNonNegativeOptional(inputs.gst);
    var wastage = parseNonNegativeOptional(inputs.wastage);

    if (weight.status === 'invalid' || finalPrice.status === 'invalid' || gst.status === 'invalid' || wastage.status === 'invalid') {
      return {
        status: 'invalid',
        hint: 'Please enter valid positive numbers for weight and price paid, and non-negative GST / wastage %.',
      };
    }

    if (weight.status === 'empty' || finalPrice.status === 'empty') {
      return {
        status: 'incomplete',
        hint: 'Enter the ornament weight and final price paid to find the gold rate per gram at purchase.',
      };
    }

    var subtotal = finalPrice.value / (1 + gst.value / 100);
    var gstRemoved = finalPrice.value - subtotal;
    var goldValue = subtotal / (1 + wastage.value / 100);
    var wastageRemoved = subtotal - goldValue;
    var goldRatePerGram = goldValue / weight.value;

    return {
      status: 'ok',
      weight: weight.value,
      finalPrice: finalPrice.value,
      gstPct: gst.value,
      wastagePct: wastage.value,
      subtotal: cleanZero(subtotal),
      gstRemoved: cleanZero(gstRemoved),
      goldValue: cleanZero(goldValue),
      wastageRemoved: cleanZero(wastageRemoved),
      goldRatePerGram: cleanZero(goldRatePerGram),
    };
  }

  return {
    DEFAULT_GST: DEFAULT_GST,
    formatINR: formatINR,
    formatPercent: formatPercent,
    formatGrams: formatGrams,
    parsePositive: parsePositive,
    parseNonNegativeOptional: parseNonNegativeOptional,
    calculateRateToPrice: calculateRateToPrice,
    calculatePriceToWastage: calculatePriceToWastage,
    calculateProfitLoss: calculateProfitLoss,
    calculatePurchaseRate: calculatePurchaseRate,
  };
});
