import YahooFinance from "yahoo-finance2/src/index.ts";

export const IDX_TICKER_SUFFIX = ".JK";
export const DEFAULT_START_DATE = "2023-01-01";
export const yf = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
