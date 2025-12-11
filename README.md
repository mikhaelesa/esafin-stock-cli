# Stock CLI - Multifactor Stock Analysis Tool (IDX)

**Stock CLI** is a robust Command Line Interface (CLI) application built with JavaScript (Node.js/Bun) designed to assist traders and investors in analyzing Indonesian stocks (IDX) efficiently.

This tool integrates data from Yahoo Finance to provide historical price data, financial statements, technical indicators, and a comprehensive **Multifactor Trading Signal Generator** complete with risk management calculations.

## 📋 Key Features

- **Historical Data:** Fetch OHLCV data with customizable timeframes.
- **Snapshot:** View real-time/delayed price summaries and basic valuation metrics (P/E, Market Cap).
- **Fundamental Reports:** Access Income Statements, Balance Sheets, and Cash Flows (Quarterly/Annual).
- **Technical Analysis:** Calculate specific indicators on demand (SMA, RSI, MACD).
- **Smart Trading Signals:** Generate _Buy/Sell/Hold_ recommendations using a multifactor model (Trend, Momentum, Volume, Fundamentals) complete with **Stop-Loss**, **Take-Profit**, and **Pivot Point** levels.

---

## 🚀 Installation & Setup

To build this project from source, you need to have **[Bun](https://bun.sh/)** installed on your machine.

### 1. Clone & Install Dependencies

Open your terminal and run the following commands:

```bash
# Clone the repository
git clone https://github.com/mikhaelesa/esafin-stock-cli.git
cd esafin-stock-cli

# Install dependencies using pnpm
pnpm install
```

### 2\. Build Executable

To compile the application into a standalone executable file:

```bash
pnpm run build
```

This command runs `bun build ./index.js --compile --outfile ./bin/esafin`.
After the process finishes, you will find the executable file in **bin directory**:

- **Windows:** `bin/esafin.exe`
- **Linux/macOS:** `bin/esafin`

### 3\. Setting up PATH on Windows (Run Anywhere)

To run `esafin.exe` from any directory without specifying its full path, you need to add the project folder to your Windows PATH environment variable.

#### Steps to Add to PATH:

1.  **Locate the Executable:** Find the folder where you saved the `esafin.exe` file (the root directory of your cloned project, e.g., `D:\esafin-stock-cli\bin`). Copy this absolute path.
2.  **Open Environment Variables:** Search for "Edit the system environment variables" in the Windows Start menu and open it.
3.  **Access Variables:** Click the **"Environment Variables..."** button.
4.  **Edit PATH:** In the **"User variables"** section (or "System variables" if you want all users to access it), find and select the variable named **`Path`** (or `PATH`), then click **"Edit..."**.
5.  **Add New Entry:** Click **"New"** and paste the folder path you copied in Step 1 (e.g., `D:\esafin-project\bin`).
6.  **Save:** Click **"OK"** on all open windows to save the changes.

> ⚠️ **IMPORTANT:** You **must restart your computer** (or at least close and reopen all command-line windows and possibly log out/log in) for the new PATH setting to take effect fully.

---

## 🏃‍♂️ How to Run

Once the PATH is set up, you can execute the program from any directory.

**Example (Windows/Linux/macOS):**

```bash
# Run command from any folder after PATH setup
esafin signal BBCA
```

---

## 🛠️ Available Commands

Below is the complete list of commands, parameters, and their usage.

### 1\. `fetch`

Retrieve historical price data (Open, High, Low, Close, Volume).

**Syntax:**

```bash
esafin fetch <ticker> [options]
```

**Options:**

- `--start`, `-s` : Start date (Format: YYYY-MM-DD). _Default: Last 1 month._
- `--end`, `-e` : End date (Format: YYYY-MM-DD). _Default: Today._
- `--interval`, `-i` : Data timeframe (`1d`, `1wk`, `1mo`, `1h`, `5m`, etc). _Default: `1d`._

**Example:**

```bash
esafin fetch TLKM -s 2024-01-01 -i 1wk
```

---

### 2\. `snapshot`

Display a summary of current market data and basic valuation ratios.

**Syntax:**

```bash
esafin snapshot <ticker>
```

**Output Includes:** Last Price, Market Cap, Trailing P/E Ratio, and 50-Day Moving Average.

---

### 3\. `fundamental`

Retrieve company financial statements.

**Syntax:**

```bash
esafin fundamental <ticker> [options]
```

**Options:**

- `--type`, `-t` : Report type, `quarterly` or `annual`. _Default: `quarterly`._
- `--start`, `-s` : Report start date filter.

**Example:**

```bash
esafin fundamental BBRI -t annual
```

_\> **Note:** Fundamental data for IDX stocks is often returned in **USD** by the data source. Please pay attention to the currency unit displayed in the table._

---

### 4\. `analyze`

Calculate specific technical indicators on demand.

**Syntax:**

```bash
esafin analyze <ticker> [options]
```

**Options:**

- `--ma <number>` : Calculate Simple Moving Average (SMA) with period N.
- `--rsi <number>` : Calculate Relative Strength Index (RSI) with period N.
- `--macd` : (Flag) Enable MACD (12, 26, 9).
- `--start`, `-s` : Start date for calculation data.
- `--interval`, `-i`: Data timeframe.

**Example:**

```bash
# Analyze SMA-50 and RSI-14 for GOTO
esafin analyze GOTO --ma 50 --rsi 14
```

---

### 5\. `signal` (⭐ Star Feature)

Generates a comprehensive analysis and trading signals (Buy/Sell/Hold) based on a **Multifactor System**.

**Syntax:**

```bash
esafin signal <ticker> [options]
```

**Options:**

- `--interval`, `-i` : Timeframe for analysis. _Default: `1d`._

**Analysis Components:**

1.  **Core Technicals:** SMA-20, RSI-14, MACD Crossover.
2.  **Trend Confirmation:** Checks price against SMA-200 (Long Term). _Falls back to SMA-100 if data is insufficient._
3.  **Volume Confirmation:** Checks if Volume \> VMA-20 (Volume Moving Average).
4.  **Fundamental Check:** Basic valuation check using P/E Ratio.
5.  **Risk Management (ATR):**
    - Calculates **Stop-Loss** recommendation (2x ATR).
    - Calculates **Take-Profit** recommendation (4x ATR).
    - Warns if volatility is too high.
6.  **Key Levels:** Displays Classic **Pivot Point**, **Support 1**, and **Resistance 1** for the next trading session.

**Example:**

```bash
esafin signal ASII
```

---

## ⚠️ Disclaimer

This application is for educational and analytical purposes only. Data is provided by third-party sources (Yahoo Finance) and may be delayed. **All investment or trading decisions are the sole responsibility of the user.** The authors of this code are not responsible for any financial losses incurred.
