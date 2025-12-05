#!/usr/bin/env node
// index.js

import yargs from "yargs";
import { hideBin } from "yargs/helpers";
// ASUMSI: Import dataFetcher dan config dari file lokal Anda
import {
  getFundamentalsTimeSeries,
  getHistoricalData,
  getQuoteSummary,
} from "./services/dataFetcher.js";
// Import calculatePivotPoints yang baru
import { DEFAULT_START_DATE } from "./config/index.js";
import {
  calculateATR,
  calculateMACD,
  calculatePivotPoints,
  calculateRSI,
  calculateSMA,
  calculateVolumeSMA,
} from "./services/technicalAnalyzer.js";

// --- HELPER FUNCTIONS ---

const formatValue = (value, isCurrency = false) => {
  if (value === undefined || value === null) return "N/A";

  let numValue = value;
  if (typeof value === "string" && !isNaN(Number(value))) {
    numValue = Number(value);
  }

  if (typeof numValue === "number") {
    if (isCurrency) {
      // Pembulatan dan pemformatan mata uang (untuk StopLoss/TakeProfit/Pivot)
      return Math.round(numValue).toLocaleString("id-ID");
    }

    // Pemformatan angka besar (untuk Market Cap)
    if (Math.abs(numValue) >= 1e12) return (numValue / 1e12).toFixed(2) + "T";
    if (Math.abs(numValue) >= 1e9) return (numValue / 1e9).toFixed(2) + "B";
    if (Math.abs(numValue) >= 1e6) return (numValue / 1e6).toFixed(2) + "M";

    return numValue.toFixed(2);
  }
  return String(value);
};

const getPastDate = (daysAgo) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
};

const displayFundamentalReport = (data, reportType) => {
  if (!data || data.length === 0) return;

  console.log(
    `\n--- Laporan Fundamental (${reportType.toUpperCase()} - ${
      data.length
    } Periode Ditemukan) ---`
  );
  const MONETARY_UNIT = "USD";

  data.forEach((item, index) => {
    console.log(
      `\n============== Periode: ${
        item.date?.toISOString().split("T")[0] ?? "N/A"
      } (${item.periodType ?? "N/A"}) ==============`
    );

    const incomeStatement = [
      {
        Properti: "Total Pendapatan",
        Nilai: formatValue(item.totalRevenue),
        Satuan: MONETARY_UNIT,
      },
      {
        Properti: "Laba Bersih",
        Nilai: formatValue(item.netIncomeCommonStockholders),
        Satuan: MONETARY_UNIT,
      },
      {
        Properti: "EPS Dasar",
        Nilai: formatValue(item.basicEPS),
        Satuan: "Rp/Lembar",
      },
    ];
    console.log("\n--- Laba/Rugi (Income Statement) ---");
    console.table(incomeStatement.filter((d) => d.Nilai !== "N/A"));

    const balanceSheet = [
      {
        Properti: "Total Aset",
        Nilai: formatValue(item.totalAssets),
        Satuan: MONETARY_UNIT,
      },
      {
        Properti: "Total Ekuitas",
        Nilai: formatValue(item.stockholdersEquity),
        Satuan: MONETARY_UNIT,
      },
    ];
    console.log("\n--- Neraca (Balance Sheet) ---");
    console.table(balanceSheet.filter((d) => d.Nilai !== "N/A"));

    if (index < data.length - 1) {
      console.log(
        "--------------------------------------------------------------------------------"
      );
    }
  });

  console.log(
    `\nPERINGATAN: Data Fundamental IDX yang bersumber dari Yahoo Finance kemungkinan besar dalam satuan ${MONETARY_UNIT}.`
  );
};

// --- LOGIKA GENERATE SIGNAL MULTIFAKTORIAL (UPDATED: Tambah pivotPoints) ---

const generateSignal = (dataWithIndicators, quoteSummary, pivotPoints) => {
  if (!dataWithIndicators || dataWithIndicators.length < 1) {
    return {
      overall: "HOLD",
      reasons: ["Tidak ada data yang cukup untuk analisis."],
      riskMetrics: null,
      weight: 0,
      pivotPoints: null,
    };
  }

  const latest = dataWithIndicators[dataWithIndicators.length - 1];
  const secondLatest = dataWithIndicators[dataWithIndicators.length - 2];
  let signals = [];
  let reasons = [];
  let weight = 0;

  // --- 1. Sinyal Teknikal Dasar (Weight: +/- 1 per indikator) ---

  // SMA-20
  if (latest.SMA_20 !== null) {
    if (latest.close > latest.SMA_20) {
      signals.push("BUY");
      reasons.push(`[SMA-20]: Harga di atas rata-rata 20 hari.`);
      weight += 1;
    } else if (latest.close < latest.SMA_20) {
      signals.push("SELL");
      reasons.push(`[SMA-20]: Harga di bawah rata-rata 20 hari.`);
      weight -= 1;
    }
  }

  // RSI-14
  if (latest.RSI !== null) {
    if (latest.RSI < 30) {
      signals.push("STRONG BUY");
      reasons.push(`[RSI-14]: Di bawah 30 (Oversold).`);
      weight += 2;
    } else if (latest.RSI > 70) {
      signals.push("STRONG SELL");
      reasons.push(`[RSI-14]: Di atas 70 (Overbought).`);
      weight -= 2;
    }
  }

  // MACD Crossover
  if (latest.MACD !== null && secondLatest?.MACD !== null) {
    const macdLine = latest.MACD;
    const signalLine = latest.SignalLine;
    const prevMACD = secondLatest.MACD;
    const prevSignal = secondLatest.SignalLine;

    if (macdLine > signalLine && prevMACD < prevSignal) {
      signals.push("BUY");
      reasons.push(`[MACD]: Crossover Bullish (MACD di atas Signal).`);
      weight += 1;
    } else if (macdLine < signalLine && prevMACD > prevSignal) {
      signals.push("SELL");
      reasons.push(`[MACD]: Crossover Bearish (MACD di bawah Signal).`);
      weight -= 1;
    }
  }

  // --- 2. Konfirmasi Multifaktorial (Weight: +/- 0.5 per faktor) ---

  // a. Konfirmasi Tren Jangka Panjang (SMA-LongTerm: 200/100)
  if (latest.SMA_LongTerm !== null) {
    if (latest.close > latest.SMA_LongTerm) {
      reasons.push(`[KONFIRMASI TREND]: Harga di atas MA Jangka Panjang.`);
      weight += 0.5;
    } else {
      reasons.push(`[KONFIRMASI TREND]: Harga di bawah MA Jangka Panjang.`);
      weight -= 0.5;
    }
  }

  // b. Konfirmasi Volume (Volume > VMA-20 DUKUNGAN Trend)
  if (
    latest.VMA_20 !== null &&
    latest.volume !== null &&
    latest.SMA_20 !== null
  ) {
    const isVolumeAboveVMA = latest.volume > latest.VMA_20;
    const isBullish = latest.close > latest.SMA_20;

    if (isVolumeAboveVMA) {
      if (isBullish) {
        reasons.push(
          `[KONFIRMASI VOLUME]: Volume di atas VMA-20 dan mendukung tren kenaikan.`
        );
        weight += 0.5;
      } else {
        reasons.push(
          `[KONFIRMASI VOLUME]: Volume di atas VMA-20, mengkonfirmasi tren penurunan. Hati-hati!`
        );
        weight -= 0.5;
      }
    }
  }

  // c. Fundamental (P/E Ratio Sederhana)
  const peRatio = quoteSummary?.trailingPE;
  if (peRatio && peRatio > 0) {
    if (peRatio < 20) {
      reasons.push(
        `[FUNDAMENTAL]: P/E Ratio (${peRatio.toFixed(1)}) wajar/murah.`
      );
      weight += 0.5;
    } else if (peRatio > 30) {
      reasons.push(
        `[FUNDAMENTAL]: P/E Ratio (${peRatio.toFixed(1)}) mahal/premium.`
      );
      weight -= 0.5;
    }
  }

  // --- 3. Manajemen Risiko (ATR) ---
  let riskMetrics = null;
  if (latest.ATR !== null) {
    const atr = latest.ATR;

    const stopLossLevel = Math.round(latest.close - 2 * atr);
    const takeProfitLevel = Math.round(latest.close + 4 * atr);

    riskMetrics = {
      ATR: atr,
      StopLoss: stopLossLevel,
      TakeProfit: takeProfitLevel,
      RiskRewardRatio: "1:2 (SL 2x ATR, TP 4x ATR)",
    };

    // Filter Volatilitas
    const volatilityThreshold = latest.close * 0.05;
    if (atr > volatilityThreshold) {
      reasons.push(`[RISIKO]: Volatilitas (ATR) tinggi. Hati-hati.`);
      weight *= 0.8;
    }
  }

  // --- Penentuan Sinyal Keseluruhan ---
  let overallSignal = "HOLD";

  if (weight > 1.5) {
    overallSignal = "STRONG BUY";
  } else if (weight >= 0.5) {
    overallSignal = "BUY";
  } else if (weight < -1.5) {
    overallSignal = "STRONG SELL";
  } else if (weight <= -0.5) {
    overallSignal = "SELL";
  }

  signals = [...new Set(signals)];

  // Mengembalikan data pivotPoints yang diterima
  return {
    overall: overallSignal,
    reasons,
    weight,
    signals,
    riskMetrics,
    pivotPoints,
  };
};

// --- YARGS COMMAND HANDLER ---

yargs(hideBin(process.argv))
  .scriptName("esafin")
  .usage("$0 <cmd> [args]")

  // ... (COMMAND FETCH, SNAPSHOT, FUNDAMENTAL, ANALYZE tetap sama) ...
  .command(
    "fetch <ticker>",
    "Mengambil data harga historis saham.",
    (yargs) => {
      yargs
        .positional("ticker", { type: "string", describe: "Simbol saham IDX." })
        .option("start", {
          alias: "s",
          type: "string",
          description: "Tanggal mulai data (YYYY-MM-DD)",
          default: DEFAULT_START_DATE,
        })
        .option("end", {
          alias: "e",
          type: "string",
          description: "Tanggal akhir data (YYYY-MM-DD).",
          default: undefined,
        })
        .option("interval", {
          alias: "i",
          type: "string",
          description: "Timeframe/interval data (e.g., 1d, 5m).",
          default: "1d",
        });
    },
    async (argv) => {
      try {
        const data = await getHistoricalData(
          argv.ticker,
          argv.start,
          argv.end,
          argv.interval
        );
        if (data && data.length > 0) {
          console.table(
            data.map((item) => ({
              Date: item.date?.toISOString().split("T")[0] ?? "N/A",
              Open: item.open?.toFixed(0) ?? "N/A",
              Close: item.close?.toFixed(0) ?? "N/A",
              Volume: item.volume?.toLocaleString("id-ID") ?? "N/A",
            }))
          );
        } else {
          console.log(`Data untuk ${argv.ticker} tidak tersedia.`);
        }
      } catch (error) {
        console.error(`\n[PROSES GAGAL]: ${error.message}`);
      }
    }
  )

  .command(
    "snapshot <ticker>",
    "Mengambil ringkasan harga dan metrik terbaru.",
    (yargs) => {
      yargs.positional("ticker", {
        type: "string",
        describe: "Simbol saham IDX.",
      });
    },
    async (argv) => {
      try {
        const result = await getQuoteSummary(argv.ticker);
        console.log(
          `\n--- Ringkasan Saham: ${result.longName ?? result.shortName} (${
            result.symbol
          }) ---`
        );
        const displayData = [
          {
            Properti: "Harga Terakhir",
            Nilai: formatValue(result.regularMarketPrice, true),
            Satuan: result.currency,
          },
          { Properti: "P/E Ratio", Nilai: formatValue(result.trailingPE) },
          {
            Properti: "Market Cap",
            Nilai: formatValue(result.marketCap),
            Satuan: result.currency,
          },
        ];
        console.table(displayData.filter((d) => d.Nilai !== "N/A"));
      } catch (error) {
        console.error(`\n[PROSES GAGAL]: ${error.message}`);
      }
    }
  )

  .command(
    "fundamental <ticker>",
    "Mengambil laporan keuangan.",
    (yargs) => {
      yargs
        .positional("ticker", { type: "string", describe: "Simbol saham IDX." })
        .option("start", {
          alias: "s",
          type: "string",
          description: "Tanggal mulai laporan.",
          default: DEFAULT_START_DATE,
        })
        .option("type", {
          alias: "t",
          type: "string",
          description: "Tipe laporan: quarterly (q) atau annual (a).",
          choices: ["quarterly", "annual", "q", "a"],
          default: "quarterly",
        });
    },
    async (argv) => {
      try {
        const reportType =
          argv.type === "q"
            ? "quarterly"
            : argv.type === "a"
            ? "annual"
            : argv.type;
        const data = await getFundamentalsTimeSeries(
          argv.ticker,
          argv.start,
          argv.end,
          reportType
        );
        displayFundamentalReport(data, reportType);
      } catch (error) {
        console.error(`\n[PROSES GAGAL]: ${error.message}`);
      }
    }
  )

  .command(
    "analyze <ticker>",
    "Menghitung indikator teknikal.",
    (yargs) => {
      yargs
        .positional("ticker", { type: "string", describe: "Simbol saham IDX." })
        .option("ma", {
          type: "number",
          description: "Periode Simple Moving Average (SMA). Default: 0 (off).",
          default: 0,
        })
        .option("rsi", {
          type: "number",
          description:
            "Periode Relative Strength Index (RSI). Default: 0 (off).",
          default: 0,
        })
        .option("macd", {
          type: "boolean",
          description:
            "Aktifkan Moving Average Convergence Divergence (MACD) [12, 26, 9].",
          default: false,
        })
        .option("start", {
          alias: "s",
          type: "string",
          description: "Tanggal mulai data (YYYY-MM-DD)",
          default: DEFAULT_START_DATE,
        })
        .option("interval", {
          alias: "i",
          type: "string",
          description: "Timeframe/interval data (e.g., 1d, 1mo).",
          default: "1d",
        })
        .option("end", {
          alias: "e",
          type: "string",
          description: "Tanggal akhir data (YYYY-MM-DD).",
          default: undefined,
        });
    },
    async (argv) => {
      try {
        let maWindow = argv.ma;
        let rsiWindow = argv.rsi;
        let shouldCalculateMACD = argv.macd;

        if (
          maWindow === 0 &&
          rsiWindow === 0 &&
          !shouldCalculateMACD &&
          !argv.hasOwnProperty("ma") &&
          !argv.hasOwnProperty("rsi") &&
          !argv.hasOwnProperty("macd")
        ) {
          rsiWindow = 14;
        }

        const shouldCalculateSMA = maWindow > 0;
        const shouldCalculateRSI = rsiWindow > 0;

        if (
          !shouldCalculateSMA &&
          !shouldCalculateRSI &&
          !shouldCalculateMACD
        ) {
          console.error(
            "[PERINGATAN]: Gunakan --ma N, --rsi N, atau --macd untuk menghitung indikator."
          );
          return;
        }

        const requiredDataLength = Math.max(
          maWindow,
          rsiWindow,
          shouldCalculateMACD ? 34 : 0
        );

        const rawData = await getHistoricalData(
          argv.ticker,
          argv.start,
          argv.end,
          argv.interval
        );

        if (rawData.length < requiredDataLength) {
          console.error(
            `\n[PROSES GAGAL]: Data hanya ${rawData.length} periode. Perlu minimal ${requiredDataLength} periode untuk perhitungan yang diminta.`
          );
          return;
        }

        let dataWithIndicators = rawData;

        if (shouldCalculateSMA) {
          console.log(
            `Menghitung Simple Moving Average (${maWindow} periode)...`
          );
          dataWithIndicators = calculateSMA(dataWithIndicators, maWindow);
        }

        if (shouldCalculateRSI) {
          console.log(
            `Menghitung Relative Strength Index (${rsiWindow} periode)...`
          );
          dataWithIndicators = calculateRSI(dataWithIndicators, rsiWindow);
        }

        if (shouldCalculateMACD) {
          console.log(`Menghitung MACD (12, 26, 9)...`);
          dataWithIndicators = calculateMACD(dataWithIndicators);
        }

        const last5Data = dataWithIndicators.slice(-5);

        if (last5Data.length > 0) {
          const indicatorsList = [];
          if (shouldCalculateSMA) indicatorsList.push(`SMA-${maWindow}`);
          if (shouldCalculateRSI) indicatorsList.push(`RSI-${rsiWindow}`);
          if (shouldCalculateMACD) indicatorsList.push(`MACD`);

          console.log(
            `\n--- Hasil Analisis ${argv.ticker} (${
              argv.interval
            }) [${indicatorsList.join(" | ")}] (5 Data Terbaru) ---`
          );

          const tableOutput = last5Data.map((item) => {
            const row = {
              Date: item.date?.toISOString().split("T")[0] ?? "N/A",
              Close: item.close?.toFixed(0) ?? "N/A",
            };

            if (shouldCalculateSMA) {
              row[`SMA-${maWindow}`] =
                item.SMA !== null ? item.SMA.toFixed(2) : "---";
            }
            if (shouldCalculateRSI) {
              row[`RSI-${rsiWindow}`] =
                item.RSI !== null ? item.RSI.toFixed(2) : "---";
            }
            if (shouldCalculateMACD) {
              row[`MACD`] = item.MACD !== null ? item.MACD.toFixed(2) : "---";
              row[`Signal`] =
                item.SignalLine !== null ? item.SignalLine.toFixed(2) : "---";
              row[`Histogram`] =
                item.Histogram !== null ? item.Histogram.toFixed(2) : "---";
            }
            return row;
          });

          console.table(tableOutput);
        }
      } catch (error) {
        console.error(`\n[PROSES GAGAL]: ${error.message}`);
      }
    }
  )

  // --- COMMAND SIGNAL ---
  .command(
    "signal <ticker>",
    "Menghasilkan sinyal trading dengan Konfirmasi Multifaktorial, Risiko, dan Level Kunci.",
    (yargs) => {
      yargs
        .positional("ticker", { type: "string", describe: "Simbol saham IDX." })
        .option("interval", {
          alias: "i",
          type: "string",
          description: "Timeframe/interval data.",
          default: "1d",
        });
    },
    async (argv) => {
      try {
        const ticker = argv.ticker;
        const interval = argv.interval;
        const maWindow = 20;
        const vmaWindow = 20;
        const rsiWindow = 14;
        const atrWindow = 14;
        const ma100Window = 100;
        const ma200Window = 200;
        const minMacdLength = 34;

        // 1. Tentukan Tanggal Mulai Dinamis
        let daysNeeded =
          interval === "1d"
            ? ma200Window + 5
            : interval === "1wk"
            ? 52 * 7
            : 100;
        const maxDays = 250;
        if (daysNeeded > maxDays) daysNeeded = maxDays;
        const startDate = getPastDate(daysNeeded);

        console.log(`\n--- Signal ${ticker} (${interval}) ---`);
        console.log(
          `Mengambil data mulai ${startDate} (${daysNeeded} hari kalender)...`
        );

        // 2. Ambil Data Historis
        const rawData = await getHistoricalData(
          ticker,
          startDate,
          undefined,
          interval
        );
        const actualDataLength = rawData.length;

        if (actualDataLength < minMacdLength) {
          console.error(
            `\n[PROSES GAGAL]: Data hanya ${actualDataLength} periode. Perlu minimal ${minMacdLength} periode untuk MACD dan indikator dasar.`
          );
          return;
        }

        const canCalculateSMA200 = actualDataLength >= ma200Window;
        const canCalculateSMA100 = actualDataLength >= ma100Window;
        const canCalculateVMA20 = actualDataLength >= vmaWindow;

        // 3. Ambil Data Snapshot
        const quoteSummary = await getQuoteSummary(ticker);

        // 4. Hitung semua Indikator
        let dataWithIndicators = rawData;

        // Hitung SMA-20 (Wajib)
        dataWithIndicators = calculateSMA(dataWithIndicators, maWindow).map(
          (item) => ({ ...item, SMA_20: item.SMA })
        );

        // Logika FALLBACK TREN JANGKA PANJANG (SMA-200 -> SMA-100)
        let longTermMA = null;
        if (canCalculateSMA200) {
          console.log(
            `Menghitung Konfirmasi Tren Jangka Panjang (SMA-${ma200Window})...`
          );
          longTermMA = calculateSMA(rawData, ma200Window);
        } else if (canCalculateSMA100) {
          console.warn(
            `[PERINGATAN]: Data hanya ${actualDataLength} periode. Menggunakan SMA-100 sebagai fallback.`
          );
          longTermMA = calculateSMA(rawData, ma100Window);
        } else {
          console.warn(
            `[PERINGATAN]: Data hanya ${actualDataLength} periode. Konfirmasi Tren Jangka Panjang diabaikan.`
          );
          longTermMA = rawData.map((item) => ({ ...item, SMA: null }));
        }

        // Gabungkan hasil longTermMA
        dataWithIndicators = dataWithIndicators.map((item, index) => ({
          ...item,
          SMA_LongTerm: longTermMA[index].SMA,
        }));

        // Hitung VMA-20
        if (canCalculateVMA20) {
          const vmaData = calculateVolumeSMA(dataWithIndicators, vmaWindow);
          dataWithIndicators = dataWithIndicators.map((item, index) => ({
            ...item,
            VMA_20: vmaData[index].VMA,
          }));
        } else {
          console.warn(
            `[PERINGATAN]: Data hanya ${actualDataLength} periode. Konfirmasi Volume diabaikan.`
          );
          dataWithIndicators = dataWithIndicators.map((item) => ({
            ...item,
            VMA_20: null,
          }));
        }

        // Hitung Indikator Lain
        dataWithIndicators = calculateRSI(dataWithIndicators, rsiWindow);
        dataWithIndicators = calculateMACD(dataWithIndicators);
        dataWithIndicators = calculateATR(dataWithIndicators, atrWindow);

        // Ambil data terbaru setelah semua perhitungan
        const latestData = dataWithIndicators[dataWithIndicators.length - 1];

        // Hitung Titik Pivot (Support & Resistance)
        const pivotPoints = calculatePivotPoints(latestData);

        // 5. Hasilkan Sinyal
        const result = generateSignal(
          dataWithIndicators,
          quoteSummary,
          pivotPoints
        );

        // 6. Tampilkan Hasil
        const closeDate = latestData.date.toISOString().split("T")[0];
        const formattedClosePrice = formatValue(latestData.close, true);

        console.log("\n=============================================");
        console.log(
          `💵 Harga Tutup Terakhir (${closeDate}): **${formattedClosePrice}**`
        );
        console.log(
          `📈 SINYAL KESELURUHAN: **${
            result.overall
          }** (Skor: ${result.weight.toFixed(1)})`
        );
        console.log("=============================================");

        console.log(`\n### Detail Hasil Analisis`);

        if (result.riskMetrics) {
          console.log("\n### 🛡️ Manajemen Risiko (Berdasarkan ATR)");
          console.table([
            {
              Metrik: "Volatilitas Harian (ATR-14)",
              Nilai: formatValue(result.riskMetrics.ATR),
              Satuan: "Rp",
            },
            {
              Metrik: "Rekomendasi Stop-Loss (2x ATR)",
              Nilai: formatValue(result.riskMetrics.StopLoss, true),
              Satuan: "Rp",
            },
            {
              Metrik: "Rekomendasi Target (4x ATR)",
              Nilai: formatValue(result.riskMetrics.TakeProfit, true),
              Satuan: "Rp",
            },
            {
              Metrik: "Rasio Risiko/Untung",
              Nilai: result.riskMetrics.RiskRewardRatio,
              Satuan: "N/A",
            },
          ]);
        }

        // Tampilkan Pivot Points yang baru
        if (result.pivotPoints && result.pivotPoints.PP !== null) {
          console.log("\n### 🔑 Level Harga Kunci (Pivot Points Klasik)");
          console.table([
            {
              Level: "Resistance 1 (R1)",
              Harga: formatValue(result.pivotPoints.R1, true),
            },
            {
              Level: "Titik Pivot (PP)",
              Harga: formatValue(result.pivotPoints.PP, true),
            },
            {
              Level: "Support 1 (S1)",
              Harga: formatValue(result.pivotPoints.S1, true),
            },
          ]);
          console.log(
            `Catatan: Level S/R ini berdasarkan harga hari sebelumnya dan berlaku untuk hari perdagangan berikutnya.`
          );
        }

        console.log("\n### 📝 Alasan Detail Sinyal");
        result.reasons.forEach((reason) => console.log(`* ${reason}`));
      } catch (error) {
        console.error(`\n[PROSES GAGAL]: ${error.message}`);
      }
    }
  )
  .help().argv;
