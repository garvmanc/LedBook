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

## Existing MongoDB and development

Use a transaction-capable replica set. For your own local setup create a new empty data directory and run the following with its actual path.

    mongod --dbpath PATH_TO_NEW_DIRECTORY --bind_ip 127.0.0.1 --replSet rs0
    mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'127.0.0.1:27017'}]})"

Run the second command in a separate terminal once. Then run npm run setup and configure backend/.env. npm run build compiles the client. npm start serves the compiled application and API using MONGO_URI. npm run dev starts a separate Vite development server on localhost:5173 with an API proxy to port 4100. Use npm start alongside it. npm run local always uses its own database regardless of MONGO_URI.

- JWT_SECRET requires at least 32 characters. Rotation invalidates sessions and prior backup signatures.
- PORT and ORIGIN control the Express listener and permitted browser origin. Adjust the Vite proxy if you change ports.
- SMTP_URL and MAIL_FROM enable the emailed one-time password reset code, valid for 15 minutes. Use a TLS-enabled SMTP provider. No reset code is printed.
- MAX_CUSTOMERS and MAX_SALES default to 0 for unlimited. Set 50 and 100 to try active customer and yearly posted sales caps. Cancellation does not replenish the invoice sequence. Reporting has no separate plan restrictions.
- Local MongoDB has no database password. Use only on a trusted private machine. Other local processes can access it. Do not expose these ports publicly. A hosted deployment would require independent hardening, database access control, HTTPS, monitored backups and security review.

## Design and API

React, Router, Vite, Axios, Lucide, Inter, Recharts and custom CSS live in frontend. ExcelJS and Papa Parse load on demand. backend contains Express, Mongoose, bcrypt, JWT, request guards, models, posting services, scripts and tests. shared/math.js holds integer paise and tax logic used by the preview and server. shared/reports.js builds statements and summaries from server-posted records.

POST /api/auth/register, login, forgot and reset use JSON. Send the returned token as Authorization Bearer for protected calls including POST /api/auth/password and logout. Sessions expire in eight hours. Logout invalidates existing tokens for that user. GET /api/book returns the current owner's snapshot. GET /api/records?kind=Sales&page=1&from=2026-04-01&to=2027-03-31 pages vouchers in groups of 50. GET /api/backup produces a signed archive. POST /api/book takes kind, data and optionally id, plus a unique Idempotency-Key header. Reuse the same key only to retry the same operation. The tests and seed show exact request examples.

One owner identifies a business. Master types share an indexed collection. All document types share an immutable voucher collection with bounded journal and movement rows per document. Counters and audit records are separate. Owner scope comes from the verified token. A per-business revision write serializes posting within MongoDB transactions. Journal lines have equal debit and credit totals. For example, a credit sale debits receivables and credits sales and output GST. It also debits cost of goods and credits inventory. Collections debit cash or bank and credit receivables. Allocating an existing advance changes invoice matching without recording cash twice.

Inventory uses pooled carrying value and quantity. Each inward purchase adds discounted cost including ineligible tax. Outflows consume a proportional share rounded to the nearest paise. The last unit clears residual value. Purchase return differences go to cost of goods. Sales returns use the current pool average or master cost for an empty pool. Positive adjustments use master cost. Stock dates must follow prior movements for that product.

## Verification

With a replica set available, run npm test. For launcher users set TEST_MONGO_URI to mongodb://127.0.0.1:27172/ledbook?replicaSet=ledbook while the launcher runs. For browser checks set MONGO_URI to the same address or configure the external replica set, run npm run build, npx playwright install chromium and npm run browser. CHROME_PATH can select an existing Chromium executable. Both suites create disposable timestamped databases and drop those databases after testing. Use a development database server.

The API suite covers tenant isolation, backup import, weighted cost, concurrent retry, insufficient stock, taxes, invoice numbering, advances, returns, journals, stock adjustments, service items and more. The browser suite writes dashboard.png, entry.png and invoice.pdf to the project directory. It tests seeded and empty accounts. Sample outputs from validation are included under examples.

## Scope and review points

- GST and GSTR views are preparation and reconciliation summaries. No filing, certification, portal validation, GSTIN checksum or statutory completeness is implied. Ordinary domestic supplies compare seller state to the entered place of supply. A local line splits tax into CGST and SGST with an odd paise going to SGST. Interstate lines use IGST. Inclusive amounts are backed out per line. Review exemptions, rate changes, ITC, UTGST, special supplies, reverse charge, returns and invoice requirements independently. No e-invoices or e-way bills.
- INR, English, April–March, one named bank plus cash, one stock pool and whole units. Date preference applies to table dates. Account groups are predefined. Credit limits are informational. No manual journals, payroll, multi-warehouse, serial tracking, role management or Hindi translation. Categories and units use names. Renaming a category does not cascade. Historical line snapshots stay fixed.
- Return notes are independent entries. Check original quantities and prices manually. Ageing excludes unallocated advances. Gross and trend figures use discounted line bases before GST and invoice rounding. Stock and financial position are cumulative. Review negative bank balances and customer or supplier advances for financial statement reclassification.
- The interface loads a full owner snapshot, and posting reads prior records. Client tables paginate, but large histories and embedded logos can increase memory and backup size. No large-volume benchmark, concurrency certification or external audit has been performed. Audit UI shows the latest 100 actions. Test trusted imports only.
- Linux verification used Node 24, MongoDB 7.0.24 and headless Chromium. Native macOS/Windows installation, SMTP delivery, printer hardware and every report layout remain unverified.
