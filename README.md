# Ravo — Smart Shop Manager

> **Voice-first business management application for Indian small business owners.**  
> Crafted by Maydeep with a signature purple & white design.

---

## 🚀 How to Run

1. Open `index.html` in any modern web browser (Google Chrome, Microsoft Edge, Safari, or Firefox).
2. No build tools, external servers, or package installations are required — pure vanilla JavaScript, HTML5, and CSS3.

```bash
# Example using local browser:
open /Users/mayank/.gemini/antigravity/scratch/ravo/index.html
```

---

## 🔐 Login Credentials

| Role | Username | Password | Notes |
|---|---|---|---|
| **Owner** | `owner` | `owner123` | Full administrative access to finances, sales, inventory, customers, & daily reports |
| **Worker** | `worker` | `worker123` | Worker interface restricted to incoming stock recording |
| **Worker (Alt)** | `suresh` | `suresh123` | Hindi interface preference |
| **Worker Registration** | — | — | Registration invite code: `RAVO2024` |

---

## ✨ Features List

### 🎙️ Voice AI Engine (`voice.js`)
- **Multilingual Web Speech Recognition**: Supports English (`en-IN`), Hindi (`hi-IN`), and Hinglish voice inputs.
- **Natural Language Entity Extraction**:
  - Automatically identifies customer names, products, units, quantities, prices, and payments from conversational phrases (e.g., *"Ramesh ne 5 kg rice liya 300 rupees paid"* or *"50 kg atta aaya ABC Traders se"*).
  - Handles number mapping for Hindi numeral words (*"ek"*, *"do"*, *"paanch"*, *"hazaar"*, etc.).
- **Voice Confirmation Modal Card**: Shows an editable preview of all extracted fields before committing transactions.
- **Speech API Fallback**: Clean simulated text input for environments without Web Speech API support, clearly labeled to ensure transparency.

### 👑 Owner Dashboard (`owner-dashboard.html`, `owner.js`)
1. **Overview Section**:
   - Real-time stat cards: Today's sales count, total gross revenue, amount collected, outstanding payments, and estimated profit.
   - Low-stock warning banner for items below minimum threshold.
   - Recent transactions feed (last 5 sales).
2. **Customer History & Sales Ledger**:
   - Comprehensive tabular view with customer names, products, units, totals, paid amounts, outstanding balances, and status badges (*Fully Paid*, *Partially Paid*, *Unpaid*).
   - Real-time search filter by customer or product name.
   - Manual sale entry modal with dynamic multi-product line items and instant subtotal calculation.
   - Edit and delete capabilities with automatic stock reversal.
3. **Inventory Management**:
   - Full product listing: Category, available quantity, unit, buy price, sell price, vendor, and stock status.
   - Add new product modal and quick "+📦 Stock" quantity addition modal.
   - Automatic visual warning highlights on low-stock items.
4. **Payments & Khata Ledger**:
   - Lists customers with outstanding debt and credit balances.
   - "Record Payment" workflow with partial/full settlement against customer accounts.
   - Historical payment records tracking transaction dates and payment modes.
5. **Customer Feedback**:
   - 5-star visual rating picker and comments log.
   - Filter by customer/comments and toggle resolution status.
6. **Daily Business Reports**:
   - One-click daily report generation detailing transactions, revenue, collections, outstanding dues, product-by-product breakdown, and estimated profits.
   - Complete remaining inventory audit and supplier alert reminders.
   - Disclaimer noting profit estimates based on purchase cost differentials.

### 👷 Worker Dashboard (`worker-dashboard.html`, `worker.js`)
- Dedicated, secure interface for shop workers.
- **Role-based security isolation**: No access to customer financial records, sales revenue, margins, or profit.
- Quick voice or form input to record incoming deliveries from vendors.
- Real-time synchronization: Adds stock directly to inventory via `AppData.addWorkerStock()`.
- Read-only audit log of today's incoming stock entries.

### 💾 Data Layer & Persistence (`data.js`, `auth.js`)
- **Shared Plain-JS Data Store**: `AppData` centralized state with realistic Indian business data (18 inventory staples, 10 customers, 5 wholesale vendors, sales, payments, and worker logs).
- **Automatic Stock Lifecycle Management**:
  - `AppData.checkStockAvailability(productId, qty)`: Verifies quantity availability.
  - `AppData.deductStock(productId, qty)`: Subtracts stock on sale confirmation.
  - `AppData.reverseStockDeduction(saleId)`: Restores stock on sale edits and deletions.
  - `AppData.addWorkerStock(entry)`: Increments inventory on incoming stock.
- **LocalStorage Persistence**: State persists across page refreshes and browser sessions.
- **Session & Route Guarding**: Authenticated sessions stored in `sessionStorage` with role gates.
- **Tri-lingual UI Labels**: English, Hindi (हिन्दी), and Gujarati (ગુજરાતી) display toggles.

---

## 📁 Project Structure

```
ravo/
├── index.html              # Branded login page & role chooser (Owner / Worker)
├── styles.css              # Global design system (Purple #5426A8, lavender, responsive)
├── data.js                 # Central AppData store, inventory management, persistence
├── auth.js                 # Session management, authentication, role verification
├── voice.js                # Web Speech API, NLP entity extraction, confirmation cards
├── owner-dashboard.html    # Full owner management console (6 sections + mic FAB)
├── owner.js                # Owner dashboard controller, charts, modals, calculations
├── worker-dashboard.html   # Worker incoming stock interface
├── worker.js               # Worker dashboard controller
└── README.md               # Documentation & user guide
```
