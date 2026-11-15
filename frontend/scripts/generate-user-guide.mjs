import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const outputDirectory = path.resolve(scriptDirectory, "../public/guides");
const outputFile = path.join(outputDirectory, "shop-pos-user-guide.pdf");
const assetDirectory = path.resolve(scriptDirectory, "../src/assets");

const pdf = await PDFDocument.create();
pdf.setTitle("Shop POS User Guide");
pdf.setAuthor("Shop POS · Prepared with Love by Jugger.space");
pdf.setSubject("Administrator and store associate operating guide");
pdf.setKeywords(["Shop POS", "Jugger.space", "point of sale", "administrator", "associate", "billing", "inventory"]);
pdf.setCreationDate(new Date("2026-11-15T00:00:00+05:30"));

const regular = await pdf.embedFont(StandardFonts.Helvetica);
const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
const mono = await pdf.embedFont(StandardFonts.Courier);
const juggerMark = await pdf.embedPng(await readFile(path.join(assetDirectory, "LOGO_JS.png")));
const pageSize = [595.28, 841.89];
const palette = {
  ink: rgb(0.1, 0.1, 0.18),
  slate: rgb(0.29, 0.33, 0.39),
  muted: rgb(0.42, 0.45, 0.5),
  line: rgb(0.9, 0.91, 0.92),
  brand: rgb(0.7, 0.13, 0.13),
  brandLight: rgb(1, 0.95, 0.95),
  green: rgb(0.05, 0.52, 0.31),
  greenLight: rgb(0.88, 0.97, 0.92),
  red: rgb(0.75, 0.12, 0.16),
  redLight: rgb(1, 0.91, 0.91),
  white: rgb(1, 1, 1),
};

let page;
let cursorY;
let runningTitle = "Shop POS User Guide";

const clean = (value) => String(value).replace(/[^\x20-\x7E]/g, "-");

function drawShopMark(targetPage, x, y, size) {
  const stroke = Math.max(1.2, size * 0.055);
  targetPage.drawRectangle({ x, y, width: size, height: size, color: palette.brand });
  targetPage.drawRectangle({
    x: x + size * 0.22,
    y: y + size * 0.2,
    width: size * 0.56,
    height: size * 0.42,
    borderColor: palette.white,
    borderWidth: stroke,
  });
  targetPage.drawLine({
    start: { x: x + size * 0.17, y: y + size * 0.62 },
    end: { x: x + size * 0.83, y: y + size * 0.62 },
    thickness: stroke,
    color: palette.white,
  });
  targetPage.drawLine({
    start: { x: x + size * 0.25, y: y + size * 0.78 },
    end: { x: x + size * 0.75, y: y + size * 0.78 },
    thickness: stroke,
    color: palette.white,
  });
  targetPage.drawLine({
    start: { x: x + size * 0.25, y: y + size * 0.78 },
    end: { x: x + size * 0.17, y: y + size * 0.62 },
    thickness: stroke,
    color: palette.white,
  });
  targetPage.drawLine({
    start: { x: x + size * 0.75, y: y + size * 0.78 },
    end: { x: x + size * 0.83, y: y + size * 0.62 },
    thickness: stroke,
    color: palette.white,
  });
}

function wrapText(text, font, size, maxWidth) {
  const words = clean(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function addPage(title = runningTitle) {
  runningTitle = title;
  page = pdf.addPage(pageSize);
  const { width, height } = page.getSize();
  page.drawRectangle({ x: 0, y: height - 18, width, height: 18, color: palette.brand });
  drawShopMark(page, 44, height - 52, 20);
  page.drawText("SHOP POS", { x: 70, y: height - 47, size: 9, font: bold, color: palette.ink });
  page.drawText(clean(title), { x: 149, y: height - 47, size: 9, font: regular, color: palette.muted });
  page.drawLine({ start: { x: 44, y: height - 59 }, end: { x: width - 44, y: height - 59 }, thickness: 0.7, color: palette.line });
  cursorY = height - 88;
}

function ensureSpace(required, title = runningTitle) {
  if (cursorY - required < 64) addPage(`${title} - continued`);
}

function heading(text, level = 1) {
  const size = level === 1 ? 20 : 13;
  const spacing = level === 1 ? 32 : 24;
  ensureSpace(spacing + 12);
  page.drawText(clean(text), { x: 44, y: cursorY, size, font: bold, color: level === 1 ? palette.ink : palette.slate });
  cursorY -= spacing;
}

function paragraph(text, options = {}) {
  const size = options.size ?? 10;
  const lineHeight = options.lineHeight ?? 15;
  const indent = options.indent ?? 0;
  const lines = wrapText(text, options.font ?? regular, size, 507 - indent);
  ensureSpace(lines.length * lineHeight + 8);
  for (const line of lines) {
    page.drawText(line, { x: 44 + indent, y: cursorY, size, font: options.font ?? regular, color: options.color ?? palette.slate });
    cursorY -= lineHeight;
  }
  cursorY -= options.after ?? 7;
}

function bullet(text, marker = "-") {
  const lines = wrapText(text, regular, 10, 477);
  ensureSpace(lines.length * 15 + 5);
  page.drawText(marker, { x: 51, y: cursorY, size: 10, font: bold, color: palette.brand });
  for (const line of lines) {
    page.drawText(line, { x: 67, y: cursorY, size: 10, font: regular, color: palette.slate });
    cursorY -= 15;
  }
  cursorY -= 3;
}

function numbered(items) {
  items.forEach((text, index) => bullet(text, `${index + 1}.`));
}

function callout(title, text, tone = "brand") {
  const fill = tone === "red" ? palette.redLight : tone === "green" ? palette.greenLight : palette.brandLight;
  const accent = tone === "red" ? palette.red : tone === "green" ? palette.green : palette.brand;
  const lines = wrapText(text, regular, 9.5, 459);
  const height = 38 + lines.length * 14;
  ensureSpace(height + 10);
  page.drawRectangle({ x: 44, y: cursorY - height + 12, width: 507, height, color: fill, borderColor: accent, borderWidth: 0.8 });
  page.drawText(clean(title), { x: 58, y: cursorY - 8, size: 10, font: bold, color: accent });
  let textY = cursorY - 27;
  for (const line of lines) {
    page.drawText(line, { x: 58, y: textY, size: 9.5, font: regular, color: palette.slate });
    textY -= 14;
  }
  cursorY -= height + 3;
}

// Cover
page = pdf.addPage(pageSize);
{
  const { width, height } = page.getSize();
  page.drawRectangle({ x: 0, y: 0, width, height, color: palette.ink });
  page.drawRectangle({ x: 0, y: height - 26, width, height: 26, color: palette.brand });
  drawShopMark(page, 44, height - 230, 76);
  page.drawText("SHOP POS", { x: 140, y: height - 192, size: 24, font: bold, color: palette.white });
  page.drawText("STORE OPERATIONS", { x: 140, y: height - 216, size: 9, font: bold, color: palette.brand });
  page.drawText("System User Guide", { x: 44, y: height - 324, size: 34, font: bold, color: palette.white });
  page.drawText("Administrator and Store Associate", { x: 44, y: height - 358, size: 16, font: regular, color: rgb(0.78, 0.82, 0.88) });
  page.drawLine({ start: { x: 44, y: height - 395 }, end: { x: width - 44, y: height - 395 }, thickness: 2, color: palette.brand });
  page.drawText("Billing - Inventory - Payments - Reports - Security", { x: 44, y: height - 427, size: 11, font: regular, color: rgb(0.78, 0.82, 0.88) });
  page.drawText("Version 1.0", { x: 44, y: 116, size: 10, font: bold, color: palette.white });
  page.drawText("Updated 15 November 2026", { x: 44, y: 97, size: 9, font: regular, color: rgb(0.65, 0.7, 0.78) });
  page.drawText("LAN-only operation guide", { x: 44, y: 78, size: 9, font: regular, color: palette.brand });
  page.drawImage(juggerMark, { x: 44, y: 59, width: 22, height: 22 });
  page.drawText("Prepared with Love by Jugger.space", { x: 74, y: 66, size: 8.5, font: bold, color: palette.white });
  page.drawText("https://jugger.space/", { x: 74, y: 54, size: 7.5, font: regular, color: rgb(0.65, 0.7, 0.78) });
}

addPage("Getting started");
heading("1. Getting started");
paragraph("Shop POS is designed for store operations on a private local network. Use the web address supplied by your administrator, normally http://<server>:8080. Do not expose the application directly to the public internet.");
heading("Roles", 2);
bullet("ADMIN: Full access to dashboard, POS, inventory changes, bills, users, categories, insights, bill templates, backups, and system reset controls.");
bullet("ASSOCIATE: Access to POS billing, read-only inventory, their own bills, payment updates for their bills, password settings, and this guide.");
heading("Sign in and session safety", 2);
numbered([
  "Open the Shop POS web address on a device connected to the store LAN.",
  "Enter your username and password. Never share an administrator password.",
  "Use Logout when leaving a shared terminal. A system reset or account deletion immediately invalidates the session.",
]);
callout("First administrator setup", "After a new installation or full system reset, open /setup-admin. Enter the server's existing bootstrap password, then choose a new administrator username and login password. The bootstrap password is not a normal login password.");
heading("Navigation", 2);
paragraph("The sidebar shows only pages allowed for your role. The top bar displays your name and role. On smaller screens, use the menu button to open the sidebar.");

addPage("Store associate workflow");
heading("2. Store associate quick start");
heading("Create a bill", 2);
numbered([
  "Open POS (Billing). Search by product name or SKU, or select a category chip.",
  "Select a product to add it to the cart. Use plus and minus controls to change quantity. Shop POS prevents quantities above available stock.",
  "Optionally enter customer name and phone, discount percentage, and tax percentage. The system calculates the discount amount from the subtotal.",
  "Choose Paid, Unpaid, or Partially paid before checkout. For a partial payment, enter the amount received.",
  "Review subtotal, discount, tax, total, paid amount, and balance, then select Complete Bill.",
  "Print the receipt or close it. If an administrator uploaded a branded PDF template, printing uses that template automatically.",
]);
callout("Payment rules", "Paid records the full total. Unpaid records zero. Partially paid requires an amount greater than zero and less than the bill total.", "green");
heading("Stock conflicts", 2);
paragraph("If another terminal sells the same item first, checkout may show Insufficient stock. Refresh the product list, adjust the cart to the available quantity, and try again.");
heading("Keyboard tip", 2);
paragraph("The product search field receives focus automatically. Press Enter to add the first matching product.");

addPage("Bills and payments");
heading("3. Bills, payments, and receipts");
heading("Find a bill", 2);
bullet("Associates see only bills created by their account. Administrators see bills from every user.");
bullet("Use the date and payment filters to find Paid, Unpaid, or Partially paid bills.");
bullet("Select a table row to open the full receipt and payment details.");
heading("Update a payment", 2);
numbered([
  "Open the bill from My Bills or Bills.",
  "In Payment status, choose Paid, Unpaid, or Partially paid.",
  "For a partial payment, enter the exact amount collected so far.",
  "Select Save payment. The balance updates immediately.",
]);
heading("Print a bill", 2);
paragraph("Select Print from the bill detail page or completion receipt. With no uploaded template, Shop POS uses its standard A5-friendly receipt. With a template, Shop POS opens a generated PDF that combines the store background with invoice details.");
callout("PDF viewer", "The generated PDF opens in a new browser tab. Use the browser PDF viewer's Print or Download control. Allow pop-ups for the Shop POS LAN address if the tab does not open.");
heading("Verify the signed QR", 2);
numbered([
  "Sign in as an administrator or associate and open Verify Bill.",
  "Scan the printed QR with the live camera, take or upload a photo, or use a hardware scanner in the signed-code field.",
  "A first scan shows Authentic - first verification. A later scan shows Authentic - previously verified and the prior verifier and time.",
  "Treat repeated scans as a possible duplicate or reprint. Compare the physical bill, bill number, amount, items, and prior verification details before accepting it.",
]);
callout("QR privacy", "The printed QR contains an opaque token and a tamper-evident signature, not customer or sale details. Only signed-in Shop POS staff can ask the server to verify it.", "green");
heading("Void bills", 2);
paragraph("Only an administrator can void a completed bill. Voiding restores stock for products that still exist, records return transactions, marks the sale VOID, and clears its paid amount.");

addPage("Inventory and personal settings");
heading("4. Inventory and personal settings");
heading("Inventory for associates", 2);
paragraph("Associates can search inventory, filter by category, and show low-stock items. Price, cost, stock quantity, and reorder status are visible, but product changes are restricted to administrators.");
heading("Change your password", 2);
numbered([
  "Open Settings from the sidebar.",
  "Enter your current password, new password, and confirmation.",
  "Select Change password. Shop POS signs you out; sign in again using the new password.",
]);
heading("Download this guide", 2);
paragraph("Open Settings and select Download PDF guide. The guide is served by the local Shop POS server and does not require internet access.");
heading("Associate troubleshooting", 2);
bullet("Cannot sign in: confirm the username and password, then ask an administrator whether the account is active.");
bullet("No products appear: ask an administrator to add inventory or clear active filters.");
bullet("Cannot access another bill: associates are restricted to bills created by their own account.");
bullet("Session expired: sign in again. Password changes, account deletion, or a system reset invalidate active sessions.");

addPage("Administrator operations");
heading("5. Administrator operations");
heading("Dashboard and insights", 2);
bullet("Dashboard shows daily and monthly revenue, bills, profit, top products, 30-day trends, and low-stock alerts.");
bullet("Insights provides Daily, Monthly, and Yearly Sales, Profit and Loss, and Inventory reports with date filters.");
bullet("Verification History shows every successful signed-bill scan, who verified it, their role, first or repeat scan number, and the detailed date, time, seconds, and timezone.");
heading("Manage inventory", 2);
bullet("Add Product creates a product and opening stock adjustment.");
bullet("Edit changes SKU, name, category, prices, or reorder level. Use Adjust Stock for quantity changes so an audit transaction is recorded.");
bullet("Deactivate hides a product from POS without deleting historical bill snapshots.");
heading("Manage categories", 2);
paragraph("Create and edit categories from Categories. A category cannot be deleted while products reference it.");
heading("Manage users", 2);
bullet("Create associates or backup administrators. New signup requests remain inactive until approved.");
bullet("Edit a user to change name, role, active status, or password.");
bullet("Delete permanently removes the account. Historical bills remain and show the associate as Deleted user. You cannot delete your own active account.");

addPage("Administrator billing and templates");
heading("6. Administrator billing controls");
heading("Review collections", 2);
paragraph("The Bills page shows customer, associate, total, payment status, and sale status. Filter by associate, date, and payment status to identify unpaid or partially paid balances.");
heading("Branded PDF bill template", 2);
numbered([
  "Open Settings and locate Branded bill template.",
  "Prepare a PDF up to 5 MB containing the store logo, address, business or tax number, and decorative layout.",
  "Keep the lower two-thirds readable because Shop POS overlays invoice rows, payment status, and totals there.",
  "Upload and preview the PDF. Future receipt printing automatically uses its first page as the background.",
  "Use Remove to restore the standard Shop POS receipt.",
]);
callout("Template safety", "Only administrators can upload or remove a template. Both roles can print bills with the active template. Uploaded templates are stored inside PostgreSQL and are included in database backups.");
heading("Backup before destructive work", 2);
paragraph("From the server repository, load .env and run the documented pg_dump command in README.md. Store backup.sql outside the POS server and protect it as sensitive business data.");

addPage("Destructive administration");
heading("7. Destructive administration");
callout("Warning", "These controls cannot be undone. Create and verify a database backup before continuing.", "red");
heading("Erase inventory data", 2);
paragraph("Settings -> Erase inventory permanently removes products, categories, and inventory transactions while retaining users, bills, and bill item snapshots. Type ERASE INVENTORY exactly to continue.");
heading("Hard-reset Shop POS", 2);
paragraph("Hard reset deletes every user, role assignment, bill, bill item, product, category, inventory transaction, and uploaded template. It preserves the database schema and migration history.");
numbered([
  "Open Settings -> Hard-reset Shop POS.",
  "Create a verified database backup.",
  "Enter the existing FIRST_ADMIN_BOOTSTRAP_PASSWORD.",
  "Type HARD RESET SHOP POS exactly and confirm Delete everything.",
  "All sessions are invalidated and the browser returns to /setup-admin.",
  "Use the same bootstrap password to create the new first administrator, then create or approve new associates.",
]);
callout("Important", "The bootstrap password remains in the server .env file. It is required for reset authorization and first-admin setup, but it is never used as a normal account login password.", "red");

addPage("Security and support");
heading("8. Security checklist and support");
bullet("Change default admin and associate passwords before live operation.");
bullet("Use a long random JWT_SECRET, database password, bootstrap password, and pgAdmin password.");
bullet("Use a separate long random BILL_SIGNING_SECRET and keep it stable. Changing it invalidates previously printed bill signatures.");
bullet("Keep Shop POS on a trusted LAN. Restrict ports 4000, 5050, 5432, and 8080 at the router and firewall.");
bullet("Give ADMIN access only to trusted owners or managers. Keep at least one backup administrator.");
bullet("Back up PostgreSQL regularly and test restoring backups on a separate system.");
bullet("Log out shared terminals and lock the operating-system session when unattended.");
heading("Quick troubleshooting", 2);
bullet("Health check: open http://<server>:4000/health. A healthy API returns {\"ok\":true}.");
bullet("Web page unavailable: confirm Docker containers are running with docker compose ps.");
bullet("Database unavailable: confirm the db container reports healthy before restarting the API.");
bullet("Branded PDF does not open: allow pop-ups for the LAN address and verify the uploaded file is a valid PDF under 5 MB.");
bullet("Incorrect stock after a sale: review inventory adjustments and bill status; voiding a valid bill restores existing products.");
callout("Need help?", "Record the page, bill number, exact error message, and approximate time before contacting the system administrator. Never send passwords, JWT secrets, bootstrap passwords, or database backups through unsecured messaging.", "green");

// Page numbers and footer
const pages = pdf.getPages();
pages.forEach((currentPage, index) => {
  const { width } = currentPage.getSize();
  currentPage.drawLine({ start: { x: 44, y: 48 }, end: { x: width - 44, y: 48 }, thickness: 0.6, color: index === 0 ? rgb(0.24, 0.28, 0.35) : palette.line });
  if (index === 0) {
    currentPage.drawText("Shop POS v1.0 - LAN only", { x: 44, y: 29, size: 7.4, font: regular, color: rgb(0.65, 0.7, 0.78) });
  } else {
    currentPage.drawImage(juggerMark, { x: 44, y: 25, width: 14, height: 14 });
    currentPage.drawText("Shop POS - Prepared with Love by Jugger.space", { x: 64, y: 29, size: 7.4, font: regular, color: palette.muted });
  }
  const pageLabel = `${index + 1} / ${pages.length}`;
  currentPage.drawText(pageLabel, { x: width - 44 - mono.widthOfTextAtSize(pageLabel, 8), y: 31, size: 8, font: mono, color: index === 0 ? rgb(0.65, 0.7, 0.78) : palette.muted });
});

await mkdir(outputDirectory, { recursive: true });
await writeFile(outputFile, await pdf.save());
console.log(`Generated ${outputFile}`);
