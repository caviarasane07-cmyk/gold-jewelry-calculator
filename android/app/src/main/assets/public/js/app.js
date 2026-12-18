(function () {
  'use strict';

  var Calc = window.GoldCalculator;
  var HISTORY_KEY = 'gold_calc_history_v1';
  var MAX_HISTORY = 8;

  var TAB_CONFIG = {
    'rate-to-price': {
      label: 'Rate \u2192 Price',
      title: 'Rate \u2192 Final Jewelry Price',
      fields: {
        rate: { visible: true, label: 'Gold Market Rate / g (\u20b9)' },
        weight: { visible: true, label: 'Ornament Weight (g)' },
        finalPrice: { visible: false },
        purchasedValue: { visible: false },
        wastage: { visible: true },
        gst: { visible: true },
      },
      defaults: { rate: '', weight: '', wastage: '', gst: '3' },
    },
    'price-to-wastage': {
      label: 'Price \u2192 Wastage',
      title: 'Final Price \u2192 Wastage %',
      fields: {
        rate: { visible: true, label: 'Gold Market Rate / g (\u20b9)' },
        weight: { visible: true, label: 'Ornament Weight (g)' },
        finalPrice: { visible: true, label: 'Final Price Incl. GST (\u20b9)' },
        purchasedValue: { visible: false },
        wastage: { visible: false },
        gst: { visible: true },
      },
      defaults: { rate: '', weight: '', finalPrice: '', gst: '3' },
    },
    'profit-loss': {
      label: 'Profit / Loss',
      title: 'Gold Profit / Loss',
      fields: {
        rate: { visible: true, label: "Today's Gold Rate / g (\u20b9)" },
        weight: { visible: true, label: 'Ornament Weight (g)' },
        finalPrice: { visible: false },
        purchasedValue: { visible: true, label: 'Last Purchased Total Value (\u20b9)' },
        wastage: { visible: false },
        gst: { visible: false },
      },
      defaults: { rate: '', weight: '', purchasedValue: '' },
    },
    'purchase-rate': {
      label: 'Gold Rate / g',
      title: 'Gold Rate / g at Purchase',
      fields: {
        rate: { visible: false },
        weight: { visible: true, label: 'Ornament Weight (g)' },
        finalPrice: { visible: true, label: 'Final Price Paid Incl. GST (\u20b9)' },
        purchasedValue: { visible: false },
        wastage: { visible: true },
        gst: { visible: true },
      },
      defaults: { weight: '', finalPrice: '', gst: '3', wastage: '' },
    },
  };

  var state = {
    activeTab: 'rate-to-price',
    inputs: {
      'rate-to-price': Object.assign({}, TAB_CONFIG['rate-to-price'].defaults),
      'price-to-wastage': Object.assign({}, TAB_CONFIG['price-to-wastage'].defaults),
      'profit-loss': Object.assign({}, TAB_CONFIG['profit-loss'].defaults),
      'purchase-rate': Object.assign({}, TAB_CONFIG['purchase-rate'].defaults),
    },
    history: [],
    lastShareText: '',
    lastHistoryEntry: null,
  };

  var saveTimer = null;
  var toastTimer = null;

  var dom = {
    tabButtons: Array.prototype.slice.call(document.querySelectorAll('.tab-btn')),
    formTitle: document.getElementById('form-section-title'),
    resetBtn: document.getElementById('reset-btn'),
    clearHistoryBtn: document.getElementById('clear-history-btn'),
    resultSection: document.getElementById('result-section'),
    historyList: document.getElementById('history-list'),
    toast: document.getElementById('toast'),
    groups: {
      rate: document.getElementById('group-rate'),
      weight: document.getElementById('group-weight'),
      finalPrice: document.getElementById('group-final-price'),
      purchasedValue: document.getElementById('group-purchased-value'),
      wastage: document.getElementById('group-wastage'),
      gst: document.getElementById('group-gst'),
      rowPercentages: document.getElementById('row-percentages'),
    },
    labels: {
      rate: document.getElementById('label-rate'),
      weight: document.getElementById('label-weight'),
      finalPrice: document.getElementById('label-final-price'),
      purchasedValue: document.getElementById('label-purchased-value'),
    },
    inputs: {
      rate: document.getElementById('input-rate'),
      weight: document.getElementById('input-weight'),
      finalPrice: document.getElementById('input-final-price'),
      purchasedValue: document.getElementById('input-purchased-value'),
      wastage: document.getElementById('input-wastage'),
      gst: document.getElementById('input-gst'),
    },
  };

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadHistory() {
    try {
      var raw = window.localStorage.getItem(HISTORY_KEY);
      if (!raw) {
        return [];
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
    } catch (_err) {
      return [];
    }
  }

  function persistHistory(items) {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY)));
    } catch (_err) {
      // Ignore storage failures (private mode / quota)
    }
  }

  function clearHistoryStorage() {
    try {
      window.localStorage.removeItem(HISTORY_KEY);
    } catch (_err) {
      // Ignore storage failures
    }
  }

  function showToast(message) {
    if (!dom.toast) {
      return;
    }
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(function () {
      dom.toast.hidden = true;
    }, 2400);
  }

  function syncFormFields() {
    var tabId = state.activeTab;
    var cfg = TAB_CONFIG[tabId];
    var tabInputs = state.inputs[tabId];

    dom.formTitle.textContent = cfg.title;

    dom.tabButtons.forEach(function (btn) {
      var isActive = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    dom.groups.rate.hidden = !cfg.fields.rate.visible;
    if (cfg.fields.rate.visible) {
      dom.labels.rate.textContent = cfg.fields.rate.label;
    }

    dom.groups.weight.hidden = !cfg.fields.weight.visible;
    if (cfg.fields.weight.visible) {
      dom.labels.weight.textContent = cfg.fields.weight.label;
    }

    dom.groups.finalPrice.hidden = !cfg.fields.finalPrice.visible;
    if (cfg.fields.finalPrice.visible) {
      dom.labels.finalPrice.textContent = cfg.fields.finalPrice.label;
    }

    dom.groups.purchasedValue.hidden = !cfg.fields.purchasedValue.visible;
    if (cfg.fields.purchasedValue.visible) {
      dom.labels.purchasedValue.textContent = cfg.fields.purchasedValue.label;
    }

    dom.groups.wastage.hidden = !cfg.fields.wastage.visible;
    dom.groups.gst.hidden = !cfg.fields.gst.visible;
    dom.groups.rowPercentages.hidden = !cfg.fields.wastage.visible && !cfg.fields.gst.visible;
    dom.groups.rowPercentages.classList.toggle(
      'single-col',
      cfg.fields.wastage.visible !== cfg.fields.gst.visible
    );

    Object.keys(dom.inputs).forEach(function (key) {
      dom.inputs[key].value = tabInputs[key] !== undefined ? tabInputs[key] : '';
    });
  }

  function evaluateActiveTab() {
    var tabId = state.activeTab;
    var vals = state.inputs[tabId];

    if (tabId === 'rate-to-price') {
      return Calc.calculateRateToPrice({
        rate: vals.rate,
        weight: vals.weight,
        wastage: vals.wastage,
        gst: vals.gst,
      });
    }
    if (tabId === 'price-to-wastage') {
      return Calc.calculatePriceToWastage({
        rate: vals.rate,
        weight: vals.weight,
        finalPrice: vals.finalPrice,
        gst: vals.gst,
      });
    }
    if (tabId === 'profit-loss') {
      return Calc.calculateProfitLoss({
        todayRate: vals.rate,
        weight: vals.weight,
        purchasedValue: vals.purchasedValue,
      });
    }
    return Calc.calculatePurchaseRate({
      weight: vals.weight,
      finalPrice: vals.finalPrice,
      gst: vals.gst,
      wastage: vals.wastage,
    });
  }

  function renderBreakdownRow(label, value, isTotal) {
    return (
      '<div class="breakdown-row' + (isTotal ? ' total' : '') + '">' +
      '<span class="breakdown-key">' + escapeHtml(label) + '</span>' +
      '<span class="breakdown-val">' + escapeHtml(value) + '</span>' +
      '</div>'
    );
  }

  function buildOutputView(tabId, res) {
    if (tabId === 'rate-to-price') {
      var share1 = [
        'Gold Jewelry Calculator - Rate to Price',
        'Gold Rate: ' + Calc.formatINR(res.rate) + ' / g',
        'Weight: ' + Calc.formatGrams(res.weight),
        'Gold Value: ' + Calc.formatINR(res.goldValue),
        'Wastage (' + Calc.formatPercent(res.wastagePct) + '): ' + Calc.formatINR(res.wastageValue),
        'Subtotal: ' + Calc.formatINR(res.subtotal),
        'GST (' + Calc.formatPercent(res.gstPct) + '): ' + Calc.formatINR(res.gstAmount),
        'Final Jewelry Rate: ' + Calc.formatINR(res.finalRate),
      ].join('\n');

      return {
        headlineLabel: 'Final Jewelry Rate',
        headlineValue: Calc.formatINR(res.finalRate),
        headlineSub: Calc.formatGrams(res.weight) + ' @ ' + Calc.formatINR(res.rate) + ' / g',
        headlineClass: '',
        breakdownHtml: [
          renderBreakdownRow('Gold Value (' + Calc.formatGrams(res.weight) + ')', Calc.formatINR(res.goldValue), false),
          renderBreakdownRow('Wastage (' + Calc.formatPercent(res.wastagePct) + ')', Calc.formatINR(res.wastageValue), false),
          renderBreakdownRow('Subtotal', Calc.formatINR(res.subtotal), false),
          renderBreakdownRow('GST (' + Calc.formatPercent(res.gstPct) + ')', Calc.formatINR(res.gstAmount), false),
          renderBreakdownRow('Final Jewelry Rate', Calc.formatINR(res.finalRate), true),
        ].join(''),
        shareText: share1,
        historyHeadline: Calc.formatINR(res.finalRate),
        historySummary: Calc.formatGrams(res.weight) + ' \u2022 Wastage ' + Calc.formatPercent(res.wastagePct),
      };
    }

    if (tabId === 'price-to-wastage') {
      var wastagePctText = res.isZeroRounded ? '0 %' : Calc.formatPercent(res.wastagePct);
      var wastageValText = res.isZeroRounded ? '₹ 0.00' : Calc.formatINR(res.wastageValue);
      var share2 = [
        'Gold Jewelry Calculator - Price to Wastage',
        'Gold Rate: ' + Calc.formatINR(res.rate) + ' / g',
        'Weight: ' + Calc.formatGrams(res.weight),
        'Final Price (incl. GST): ' + Calc.formatINR(res.finalPrice),
        'GST Removed (' + Calc.formatPercent(res.gstPct) + '): ' + Calc.formatINR(res.gstAmount),
        'Subtotal: ' + Calc.formatINR(res.subtotal),
        'Gold Value: ' + Calc.formatINR(res.goldValue),
        'Wastage Value: ' + wastageValText,
        'Wastage %: ' + wastagePctText,
      ].join('\n');

      return {
        headlineLabel: 'Calculated Wastage',
        headlineValue: wastagePctText,
        headlineSub: 'Wastage amount: ' + wastageValText,
        headlineClass: '',
        breakdownHtml: [
          renderBreakdownRow('Final Price (incl. GST)', Calc.formatINR(res.finalPrice), false),
          renderBreakdownRow('GST Removed (' + Calc.formatPercent(res.gstPct) + ')', Calc.formatINR(res.gstAmount), false),
          renderBreakdownRow('Subtotal (excl. GST)', Calc.formatINR(res.subtotal), false),
          renderBreakdownRow('Gold Value (' + Calc.formatGrams(res.weight) + ')', Calc.formatINR(res.goldValue), false),
          renderBreakdownRow('Wastage Value', wastageValText, false),
          renderBreakdownRow('Wastage %', wastagePctText, true),
        ].join(''),
        shareText: share2,
        historyHeadline: wastagePctText,
        historySummary: Calc.formatGrams(res.weight) + ' \u2022 Paid ' + Calc.formatINR(res.finalPrice),
      };
    }

    if (tabId === 'profit-loss') {
      var label3 = 'No profit or loss';
      var value3 = Calc.formatINR(0);
      var sub3 = 'Gold value matches purchase price';
      var diffSign = '';

      if (res.outcome === 'profit') {
        label3 = 'Net Profit';
        diffSign = '+';
        value3 = '+' + Calc.formatINR(res.profitOrLoss);
        sub3 = '+' + Calc.formatPercent(res.profitOrLossPct) + ' vs purchase price';
      } else if (res.outcome === 'loss') {
        label3 = 'Net Loss';
        value3 = Calc.formatINR(res.profitOrLoss);
        sub3 = Calc.formatPercent(res.profitOrLossPct) + ' vs purchase price';
      }

      var share3 = [
        'Gold Jewelry Calculator - Profit / Loss',
        "Today's Rate: " + Calc.formatINR(res.todayRate) + ' / g',
        'Weight: ' + Calc.formatGrams(res.weight),
        'Gold Value Today: ' + Calc.formatINR(res.goldValueToday),
        'Last Purchased Value: ' + Calc.formatINR(res.purchasedValue),
        label3 + ': ' + diffSign + Calc.formatINR(res.profitOrLoss) + ' (' + diffSign + Calc.formatPercent(res.profitOrLossPct) + ')',
        'Break-even Rate / g: ' + Calc.formatINR(res.breakEvenRate) + ' / g',
      ].join('\n');

      return {
        headlineLabel: label3,
        headlineValue: value3,
        headlineSub: sub3,
        headlineClass: res.outcome,
        breakdownHtml: [
          renderBreakdownRow('Gold Value Today', Calc.formatINR(res.goldValueToday), false),
          renderBreakdownRow('Last Purchased Value', Calc.formatINR(res.purchasedValue), false),
          renderBreakdownRow(
            'Profit / Loss',
            diffSign + Calc.formatINR(res.profitOrLoss) + ' (' + diffSign + Calc.formatPercent(res.profitOrLossPct) + ')',
            false
          ),
          renderBreakdownRow('Break-even Rate / g', Calc.formatINR(res.breakEvenRate) + ' / g', true),
        ].join(''),
        shareText: share3,
        historyHeadline: value3,
        historySummary: Calc.formatGrams(res.weight) + ' \u2022 Today ' + Calc.formatINR(res.todayRate) + '/g',
      };
    }

    var share4 = [
      'Gold Jewelry Calculator - Gold Rate at Purchase',
      'Weight: ' + Calc.formatGrams(res.weight),
      'Final Price Paid: ' + Calc.formatINR(res.finalPrice),
      'GST Removed (' + Calc.formatPercent(res.gstPct) + '): ' + Calc.formatINR(res.gstRemoved),
      'Subtotal: ' + Calc.formatINR(res.subtotal),
      'Wastage Removed (' + Calc.formatPercent(res.wastagePct) + '): ' + Calc.formatINR(res.wastageRemoved),
      'Gold Value: ' + Calc.formatINR(res.goldValue),
      'Gold rate per gram at purchase: ' + Calc.formatINR(res.goldRatePerGram) + ' / g',
    ].join('\n');

    return {
      headlineLabel: 'Gold rate per gram at purchase',
      headlineValue: Calc.formatINR(res.goldRatePerGram) + ' / g',
      headlineSub: 'Pure gold value: ' + Calc.formatINR(res.goldValue),
      headlineClass: '',
      breakdownHtml: [
        renderBreakdownRow('Final Price Paid', Calc.formatINR(res.finalPrice), false),
        renderBreakdownRow('GST Removed (' + Calc.formatPercent(res.gstPct) + ')', Calc.formatINR(res.gstRemoved), false),
        renderBreakdownRow('Subtotal', Calc.formatINR(res.subtotal), false),
        renderBreakdownRow('Wastage Removed (' + Calc.formatPercent(res.wastagePct) + ')', Calc.formatINR(res.wastageRemoved), false),
        renderBreakdownRow('Gold Value', Calc.formatINR(res.goldValue), false),
        renderBreakdownRow('Gold Rate / g at Purchase', Calc.formatINR(res.goldRatePerGram) + ' / g', true),
      ].join(''),
      shareText: share4,
      historyHeadline: Calc.formatINR(res.goldRatePerGram) + ' / g',
      historySummary: Calc.formatGrams(res.weight) + ' \u2022 Paid ' + Calc.formatINR(res.finalPrice),
    };
  }

  function renderResult() {
    var tabId = state.activeTab;
    var res = evaluateActiveTab();

    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }

    if (res.status === 'incomplete' || res.status === 'invalid') {
      state.lastShareText = '';
      state.lastHistoryEntry = null;
      dom.resultSection.innerHTML =
        '<div class="hint-card">' + escapeHtml(res.hint) + '</div>';
      return;
    }

    if (res.status === 'warning') {
      state.lastShareText = '';
      state.lastHistoryEntry = null;
      dom.resultSection.innerHTML =
        '<div class="warning-card" role="alert">' + escapeHtml(res.warning) + '</div>';
      return;
    }

    var view = buildOutputView(tabId, res);
    state.lastShareText = view.shareText;
    state.lastHistoryEntry = {
      tabId: tabId,
      tabLabel: TAB_CONFIG[tabId].label,
      headline: view.historyHeadline,
      summary: view.historySummary,
      inputs: Object.assign({}, state.inputs[tabId]),
      timestamp: Date.now(),
    };

    dom.resultSection.innerHTML =
      '<div class="headline-card ' + escapeHtml(view.headlineClass) + '">' +
        '<div class="headline-label">' + escapeHtml(view.headlineLabel) + '</div>' +
        '<div class="headline-value">' + escapeHtml(view.headlineValue) + '</div>' +
        '<div class="headline-sub">' + escapeHtml(view.headlineSub) + '</div>' +
      '</div>' +
      '<div class="breakdown-card">' +
        '<h3 class="breakdown-title">Breakdown</h3>' +
        '<div class="breakdown-list">' + view.breakdownHtml + '</div>' +
      '</div>' +
      '<button type="button" id="share-btn" class="btn-primary">Copy / Share Result</button>';

    var shareBtn = document.getElementById('share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', handleShareClick);
    }

    saveTimer = setTimeout(function () {
      commitHistoryEntry(state.lastHistoryEntry);
    }, 900);
  }

  function commitHistoryEntry(entry) {
    if (!entry) {
      return;
    }
    var signature = JSON.stringify({
      tabId: entry.tabId,
      inputs: entry.inputs,
    });
    if (state.history.length > 0) {
      var top = state.history[0];
      var topSignature = JSON.stringify({
        tabId: top.tabId,
        inputs: top.inputs,
      });
      if (signature === topSignature) {
        return;
      }
    }
    state.history.unshift(entry);
    if (state.history.length > MAX_HISTORY) {
      state.history = state.history.slice(0, MAX_HISTORY);
    }
    persistHistory(state.history);
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      dom.historyList.innerHTML =
        '<p class="history-empty">No calculations saved yet. Valid results are saved automatically.</p>';
      return;
    }

    dom.historyList.innerHTML = state.history
      .map(function (item, idx) {
        return (
          '<button type="button" class="history-item" data-history-index="' + idx + '">' +
            '<span class="history-meta">' +
              '<span class="history-tab">' + escapeHtml(item.tabLabel) + '</span>' +
              '<span class="history-summary">' + escapeHtml(item.summary) + '</span>' +
            '</span>' +
            '<span class="history-result">' + escapeHtml(item.headline) + '</span>' +
          '</button>'
        );
      })
      .join('');
  }

  function copyFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      });
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var copied = document.execCommand('copy');
        document.body.removeChild(ta);
        if (copied) {
          resolve(true);
        } else {
          reject(new Error('Copy command failed'));
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  function handleShareClick() {
    var text = state.lastShareText;
    if (!text) {
      return;
    }

    if (state.lastHistoryEntry) {
      commitHistoryEntry(state.lastHistoryEntry);
    }

    var capShare =
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.Share;

    if (capShare && typeof capShare.share === 'function') {
      capShare
        .share({
          title: 'Gold Jewelry Calculation',
          text: text,
          dialogTitle: 'Share Calculation',
        })
        .catch(function (err) {
          var msg = err && err.message ? String(err.message).toLowerCase() : '';
          if (msg.indexOf('cancel') !== -1) {
            return;
          }
          copyFallback(text)
            .then(function () {
              showToast('Result copied to clipboard');
            })
            .catch(function () {
              showToast('Unable to share result');
            });
        });
      return;
    }

    if (navigator.share && typeof navigator.share === 'function') {
      navigator
        .share({
          title: 'Gold Jewelry Calculation',
          text: text,
        })
        .catch(function (err) {
          if (err && err.name === 'AbortError') {
            return;
          }
          copyFallback(text)
            .then(function () {
              showToast('Result copied to clipboard');
            })
            .catch(function () {
              showToast('Unable to copy result');
            });
        });
      return;
    }

    copyFallback(text)
      .then(function () {
        showToast('Result copied to clipboard');
      })
      .catch(function () {
        showToast('Unable to copy result');
      });
  }

  function bindEvents() {
    dom.tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextTab = btn.getAttribute('data-tab');
        if (!nextTab || nextTab === state.activeTab) {
          return;
        }
        if (state.lastHistoryEntry) {
          commitHistoryEntry(state.lastHistoryEntry);
        }
        state.activeTab = nextTab;
        syncFormFields();
        renderResult();
      });
    });

    Object.keys(dom.inputs).forEach(function (key) {
      dom.inputs[key].addEventListener('input', function (event) {
        state.inputs[state.activeTab][key] = event.target.value;
        renderResult();
      });
    });

    dom.resetBtn.addEventListener('click', function () {
      var tabId = state.activeTab;
      state.inputs[tabId] = Object.assign({}, TAB_CONFIG[tabId].defaults);
      syncFormFields();
      renderResult();
    });

    dom.clearHistoryBtn.addEventListener('click', function () {
      state.history = [];
      clearHistoryStorage();
      renderHistory();
      showToast('History cleared');
    });

    dom.historyList.addEventListener('click', function (event) {
      var itemBtn = event.target.closest('.history-item');
      if (!itemBtn) {
        return;
      }
      var idx = Number(itemBtn.getAttribute('data-history-index'));
      var entry = state.history[idx];
      if (!entry || !TAB_CONFIG[entry.tabId]) {
        return;
      }
      state.activeTab = entry.tabId;
      state.inputs[entry.tabId] = Object.assign({}, TAB_CONFIG[entry.tabId].defaults, entry.inputs);
      syncFormFields();
      renderResult();
    });
  }

  function init() {
    state.history = loadHistory();
    bindEvents();
    syncFormFields();
    renderResult();
    renderHistory();
  }

  init();
})();
