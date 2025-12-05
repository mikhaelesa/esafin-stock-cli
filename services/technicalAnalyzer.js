export const calculateEMA = (prices, window) => {
  const emaArray = [];
  if (prices.length < window) return prices.map(() => null);

  const multiplier = 2 / (window + 1);

  const initialSlice = prices.slice(0, window);
  let ema = initialSlice.reduce((a, b) => a + b, 0) / window;

  for (let i = 0; i < window - 1; i++) {
    emaArray.push(null);
  }
  emaArray.push(ema);

  for (let i = window; i < prices.length; i++) {
    ema = (prices[i] - ema) * multiplier + ema;
    emaArray.push(ema);
  }

  return emaArray;
};

export function calculateSMA(historicalData, window) {
  if (!historicalData || historicalData.length < window) {
    return historicalData.map((item) => ({ ...item, SMA: null }));
  }

  const prices = historicalData.map((item) => item.close);
  const result = [];

  for (let i = 0; i < historicalData.length; i++) {
    let smaValue = null;
    if (i >= window - 1) {
      const slice = prices.slice(i - window + 1, i + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      smaValue = sum / window;
    }

    result.push({ ...historicalData[i], SMA: smaValue });
  }

  return result;
}

export function calculateVolumeSMA(historicalData, window) {
  if (!historicalData || historicalData.length < window) {
    return historicalData.map((item) => ({ ...item, VMA: null }));
  }

  const volumes = historicalData.map((item) => item.volume);
  const result = [];

  for (let i = 0; i < historicalData.length; i++) {
    let vmaValue = null;
    if (i >= window - 1) {
      const slice = volumes.slice(i - window + 1, i + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      vmaValue = sum / window;
    }

    result.push({ ...historicalData[i], VMA: vmaValue });
  }

  return result;
}

export function calculateRSI(historicalData, window = 14) {
  const prices = historicalData.map((item) => item.close);
  const results = [];

  if (prices.length <= window) {
    return historicalData.map((item) => ({ ...item, RSI: null }));
  }

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 0; i < window; i++) {
    results.push({ ...historicalData[i], RSI: null });

    if (i > 0) {
      const change = prices[i] - prices[i - 1];
      if (change > 0) {
        avgGain += change;
      } else {
        avgLoss += Math.abs(change);
      }
    }
  }

  avgGain = avgGain / window;
  avgLoss = avgLoss / window;

  for (let i = window; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    let currentGain = change > 0 ? change : 0;
    let currentLoss = change < 0 ? Math.abs(change) : 0;
    let rsi = null;

    avgGain = (avgGain * (window - 1) + currentGain) / window;
    avgLoss = (avgLoss * (window - 1) + currentLoss) / window;

    if (avgLoss !== 0) {
      const rs = avgGain / avgLoss;
      rsi = 100 - 100 / (1 + rs);
    } else {
      rsi = 100;
    }

    results.push({ ...historicalData[i], RSI: rsi });
  }

  return results;
}

export function calculateMACD(
  historicalData,
  fastWindow = 12,
  slowWindow = 26,
  signalWindow = 9
) {
  const prices = historicalData.map((item) => item.close);

  const fastEMA = calculateEMA(prices, fastWindow);
  const slowEMA = calculateEMA(prices, slowWindow);

  const macdLine = fastEMA.map((f, index) => {
    const s = slowEMA[index];
    if (f === null || s === null) return null;
    return f - s;
  });

  let signalLine = macdLine.map((val) => null);

  const macdStartIndex = slowWindow - 1;
  const macdValues = macdLine.slice(macdStartIndex).filter((v) => v !== null);

  if (macdValues.length >= signalWindow) {
    const signalMultiplier = 2 / (signalWindow + 1);

    const initialSignalSlice = macdValues.slice(0, signalWindow);
    let signalEMA =
      initialSignalSlice.reduce((a, b) => a + b, 0) / signalWindow;

    let currentSignalIndex = macdStartIndex + signalWindow - 1;

    signalLine[currentSignalIndex] = signalEMA;

    for (let i = signalWindow; i < macdValues.length; i++) {
      signalEMA = (macdValues[i] - signalEMA) * signalMultiplier + signalEMA;
      currentSignalIndex++;
      signalLine[currentSignalIndex] = signalEMA;
    }
  }

  const dataWithMACD = historicalData.map((item, index) => {
    const macd = macdLine[index];
    const signal = signalLine[index];
    const histogram = macd !== null && signal !== null ? macd - signal : null;

    return { ...item, MACD: macd, SignalLine: signal, Histogram: histogram };
  });

  return dataWithMACD;
}

export function calculateATR(historicalData, window = 14) {
  if (!historicalData || historicalData.length <= window) {
    return historicalData.map((item) => ({ ...item, ATR: null }));
  }

  const trueRanges = [];

  for (let i = 0; i < historicalData.length; i++) {
    const current = historicalData[i];
    let previousClose = i > 0 ? historicalData[i - 1].close : current.close;

    const tr1 = current.high - current.low;
    const tr2 = Math.abs(current.high - previousClose);
    const tr3 = Math.abs(current.low - previousClose);

    trueRanges.push(Math.max(tr1, tr2, tr3));
  }

  const atrResults = [];
  let atr = trueRanges.slice(1, window + 1).reduce((a, b) => a + b, 0) / window;

  for (let i = 0; i <= window; i++) {
    atrResults.push(null);
  }
  atrResults.pop();

  atrResults.push(atr);

  for (let i = window + 1; i < historicalData.length; i++) {
    atr = (atr * (window - 1) + trueRanges[i]) / window;
    atrResults.push(atr);
  }

  return historicalData.map((item, index) => ({
    ...item,
    ATR: atrResults[index] !== undefined ? atrResults[index] : null,
  }));
}

/**
 * Menghitung Titik Pivot (Pivot Points - PP), Resistance 1 (R1), dan Support 1 (S1)
 * berdasarkan data harga hari terakhir.
 */
export function calculatePivotPoints(latestHistoricalData) {
  if (
    !latestHistoricalData ||
    latestHistoricalData.high === null ||
    latestHistoricalData.low === null ||
    latestHistoricalData.close === null
  ) {
    return { PP: null, R1: null, S1: null };
  }

  const { high, low, close } = latestHistoricalData;

  // 1. Hitung Pivot Point (PP)
  const pp = (high + low + close) / 3;

  // 2. Hitung Resistance 1 (R1)
  const r1 = 2 * pp - low;

  // 3. Hitung Support 1 (S1)
  const s1 = 2 * pp - high;

  // Hasil dibulatkan ke angka bulat terdekat untuk harga saham IDX
  return {
    PP: Math.round(pp),
    R1: Math.round(r1),
    S1: Math.round(s1),
  };
}
