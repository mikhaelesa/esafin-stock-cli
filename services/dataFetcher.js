// services/dataFetcher.js (Disesuaikan dan Ditambahkan)

import { IDX_TICKER_SUFFIX, yf } from "../config/index.js";

// FUNGSI 1: getHistoricalData (tetap)
export async function getHistoricalData(ticker, start, end, interval) {
  const tickerWithSuffix = `${ticker.toUpperCase()}${IDX_TICKER_SUFFIX}`;

  const params = {
    period1: start,
    interval: interval,
  };
  if (end) {
    params.period2 = end;
  }

  try {
    const results = await yf.chart(tickerWithSuffix, params);
    if (!results.quotes || results.quotes.length === 0) {
      throw new Error(
        `Ticker '${ticker}' tidak ditemukan, atau tidak ada data di rentang/interval tersebut.`
      );
    }
    const quotes = results.quotes.filter(
      (item) =>
        item.open !== null &&
        item.high !== null &&
        item.low !== null &&
        item.close !== null &&
        item.volume !== null
    );
    if (quotes.length === 0) {
      throw new Error(
        `Data harga valid untuk ${ticker} tidak ditemukan di rentang/interval tersebut.`
      );
    }
    return quotes;
  } catch (error) {
    if (error.name === "HTTPError") {
      console.error(
        `Gagal mengambil data untuk ${ticker}. Ticker mungkin salah, atau ada masalah koneksi.`
      );
    } else {
      console.error(`Gagal mengambil data untuk ${ticker}:`, error.message);
    }
    throw error;
  }
}

// FUNGSI 2: getQuoteSummary (tetap)
export async function getQuoteSummary(ticker) {
  const tickerWithSuffix = `${ticker.toUpperCase()}${IDX_TICKER_SUFFIX}`;

  try {
    const result = await yf.quote(tickerWithSuffix);

    if (!result || !result.symbol) {
      throw new Error(
        `Ticker '${ticker}' tidak ditemukan atau tidak tersedia.`
      );
    }

    return result;
  } catch (error) {
    if (error.name === "HTTPError") {
      console.error(
        `Gagal mengambil data untuk ${ticker}. Ticker mungkin salah, atau ada masalah koneksi.`
      );
    } else {
      console.error(`Gagal mengambil data untuk ${ticker}:`, error.message);
    }
    throw error;
  }
}

// FUNGSI 3 BARU: getFundamentalsTimeSeries
/**
 * Mengambil data laporan keuangan dari yahoo-finance2.fundamentalsTimeSeries().
 * @param {string} ticker - Simbol saham (e.g., 'BBCA').
 * @param {string} start - Tanggal mulai (period1).
 * @param {string | undefined} end - Tanggal akhir (period2).
 * @param {string} type - Tipe laporan ('quarterly' atau 'annual').
 */
export async function getFundamentalsTimeSeries(
  ticker,
  start,
  end,
  type = "quarterly"
) {
  const tickerWithSuffix = `${ticker.toUpperCase()}${IDX_TICKER_SUFFIX}`;

  const params = {
    period1: start,
    module: "all", // Mengambil semua data laporan yang tersedia
    type: type,
  };
  if (end) {
    params.period2 = end;
  }

  try {
    console.log(
      `Mengambil data fundamental (${type}) untuk ${ticker} dari ${start} s/d ${
        end ? end : "TERBARU"
      }...`
    );

    const results = await yf.fundamentalsTimeSeries(tickerWithSuffix, params);

    if (!Array.isArray(results) || results.length === 0) {
      throw new Error(
        `Data fundamental (${type}) untuk '${ticker}' tidak ditemukan atau tidak tersedia di rentang tanggal tersebut.`
      );
    }

    return results;
  } catch (error) {
    if (error.name === "HTTPError") {
      console.error(
        `Gagal mengambil data untuk ${ticker}. Ticker mungkin salah, atau ada masalah koneksi.`
      );
    } else {
      console.error(`Gagal mengambil data untuk ${ticker}:`, error.message);
    }
    throw error;
  }
}
