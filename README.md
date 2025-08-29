# LedBook

Local accounting and inventory for a single owner per Indian trading business. Start with a test business and check the books with your accountant before using live data. Demo names, tax identifiers and figures are fictional.

## Mac or Windows quick start

Install Node.js 24 with npm. Extract the archive. In Terminal or PowerShell, change to the extracted LedBook directory containing package-lock.json. Run these commands there.

    npm ci
    npm run local

Open http://127.0.0.1:4100 in Chrome or Edge. Keep the terminal open. The first launch needs internet for the MongoDB 7.0.24 executable. Allow at least 2 GB of free space. The launcher creates backend/.env with a random secret, compiles React and starts a persistent single-node replica set on loopback port 27172. Data lives in .ledbook/data under your home directory, outside the source tree. Stop with Ctrl+C and use npm run local to restart. Avoid running two copies against this directory. If the binary download fails, set MONGOMS_SYSTEM_BINARY to an installed MongoDB 7 mongod executable or use the external database instructions below.

For a demo, keep the app open and run **npm run seed** in another terminal from this directory. Use the generated credentials it prints. Each run registers an independent Demo account and posts through the same HTTP endpoints as the UI. No sample records enter a personal account.

## First session

1. Create an account. Enter your two-digit state code, GST status, April opening year, cash and bank opening balances. Save the profile. Unregistered sales use zero GST. A profile's open year controls posting. The top FY selector only changes the view. Moving the open year forward in Settings closes prior years irreversibly in the UI.
2. Create customers and suppliers. Use opening balances for amounts due to or from the business. Add product categories and units if desired, then add products. Enter unit cost for opening stock. Services and untracked items have no stock. To import, use a trusted CSV or XLSX with the headers in products-example.csv, up to 200 rows per batch. Import creates records. Use unique product codes.
3. Record a purchase with the supplier invoice number. Check Stock Summary. Create a sale by searching for a party and product. Press Enter to choose the first match. Discounts are absolute rupees per line. Quantities are whole units. GST-inclusive applies to the whole document. Mark eligible input credit only after checking eligibility. An invoice number is assigned on posting.
4. Open an invoice to print, duplicate or pay it. On a partial receipt, reduce both the amount and its allocation. You can split a payment across multiple open invoices. Any remainder is an advance. Reopen the receipt or note to apply the rest later. An opening balance can be settled on account. The ageing table covers invoiced amounts only.
5. Credit Notes bring customer returns into stock. Debit Notes remove supplier returns. Enter returned items and allocate against invoices if needed. Reverse linked allocations and settlements before cancelling invoices. Corrections appear under Reports. Reverse subsequent product movements first or enter a return.
6. Click a master row for its history and edit/archive controls. Use Settings to download a signed JSON backup. Restore during setup of an empty new account using the same server secret. Test restoration separately. The file is signed, readable and sensitive. Protect it and retain backend/.env securely outside the project. The HTTP restore limit is 12 MB. For larger books use a tested MongoDB backup and restore process.
7. Use Print / Save PDF or a report's PDF button and choose Save as PDF in the browser. Choose A4, disable browser headers and footers and select landscape or reduce scale for wide reports. CSV and XLSX exports use all filtered rows. Reports use transaction dates for flows and closing balances through the selected end date for stock and financial position.

