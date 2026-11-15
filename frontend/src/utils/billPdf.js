import { getBillTemplatePdf } from "../api/settings.js";
import QRCode from "qrcode";

const ascii = (value, fallback = "—") => {
  const text = String(value ?? fallback).replace(/[^\x20-\x7E]/g, "?");
  return text || fallback;
};

const money = (value) => `INR ${(Number(value) || 0).toFixed(2)}`;

const shorten = (value, limit) => {
  const text = ascii(value);
  return text.length > limit ? `${text.slice(0, limit - 3)}...` : text;
};

const paymentLabel = (status) => ({
  PAID: "Paid",
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially paid",
}[status] ?? status);

export async function openTemplatedBillPdf(bill) {
  const viewer = window.open("", "_blank");
  if (viewer) viewer.opener = null;

  try {
    const templateBytes = await getBillTemplatePdf();
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
    const template = await PDFDocument.load(templateBytes);
    if (template.getPageCount() === 0) throw new Error("The bill template has no pages");

    const output = await PDFDocument.create();
    const regular = await output.embedFont(StandardFonts.Helvetica);
    const bold = await output.embedFont(StandardFonts.HelveticaBold);
    const verificationQr = bill.verification_code
      ? await output.embedPng(await QRCode.toDataURL(bill.verification_code, {
          width: 260,
          margin: 2,
          errorCorrectionLevel: "M",
          color: { dark: "#B22222FF", light: "#FFFFFFFF" },
        }))
      : null;
    const items = bill.items ?? [];
    let itemIndex = 0;
    let pageNumber = 0;
    let lastPage;
    let lastY;

    const addPage = async () => {
      const [page] = await output.copyPages(template, [0]);
      output.addPage(page);
      pageNumber += 1;
      const { width, height } = page.getSize();
      const margin = Math.max(26, width * 0.065);
      const contentTop = height * 0.68;

      page.drawRectangle({
        x: margin - 9,
        y: 28,
        width: width - (margin - 9) * 2,
        height: contentTop - 8,
        color: rgb(1, 1, 1),
        opacity: 0.9,
      });
      page.drawText(pageNumber === 1 ? `Invoice ${ascii(bill.bill_number)}` : `Invoice ${ascii(bill.bill_number)} - continued`, {
        x: margin,
        y: contentTop - 20,
        size: 14,
        font: bold,
        color: rgb(0.06, 0.09, 0.16),
      });
      page.drawText(ascii(new Date(bill.created_at).toLocaleString("en-IN")), {
        x: margin,
        y: contentTop - 37,
        size: 8,
        font: regular,
        color: rgb(0.35, 0.4, 0.48),
      });
      page.drawText(`Customer: ${shorten(bill.customer_name || "Walk-in customer", 44)}`, {
        x: margin,
        y: contentTop - 54,
        size: 9,
        font: regular,
      });
      page.drawText(`Associate: ${shorten(bill.associate_full_name || bill.associate_username || "Deleted user", 40)}`, {
        x: margin,
        y: contentTop - 69,
        size: 9,
        font: regular,
      });

      const tableY = contentTop - 94;
      page.drawText("Item", { x: margin, y: tableY, size: 8.5, font: bold });
      page.drawText("Qty", { x: width - margin - 128, y: tableY, size: 8.5, font: bold });
      page.drawText("Rate", { x: width - margin - 88, y: tableY, size: 8.5, font: bold });
      page.drawText("Amount", { x: width - margin - 39, y: tableY, size: 8.5, font: bold });
      page.drawLine({ start: { x: margin, y: tableY - 5 }, end: { x: width - margin, y: tableY - 5 }, thickness: 0.7, color: rgb(0.7, 0.73, 0.78) });

      return { page, width, height, margin, y: tableY - 20 };
    };

    while (itemIndex < items.length || pageNumber === 0) {
      const context = await addPage();
      const minimumY = 118;

      while (itemIndex < items.length && context.y > minimumY) {
        const item = items[itemIndex];
        context.page.drawText(shorten(item.product_name_snapshot, 34), { x: context.margin, y: context.y, size: 8.5, font: regular });
        context.page.drawText(ascii(item.quantity), { x: context.width - context.margin - 124, y: context.y, size: 8.5, font: regular });
        context.page.drawText(money(item.unit_price), { x: context.width - context.margin - 91, y: context.y, size: 8, font: regular });
        context.page.drawText(money(item.line_total), { x: context.width - context.margin - 43, y: context.y, size: 8, font: regular });
        context.y -= 15;
        itemIndex += 1;
      }

      lastPage = context;
      lastY = context.y;
    }

    if (lastY < 140) {
      lastPage = await addPage();
      lastY = lastPage.y;
    }

    const totalsX = lastPage.width - lastPage.margin - 180;
    const valuesX = lastPage.width - lastPage.margin - 72;
    const totalRows = [
      ["Subtotal", money(bill.subtotal)],
      [`Discount (${Number(bill.discount_percent).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%)`, `- ${money(bill.discount_amount)}`],
      ["Tax", money(bill.tax_amount)],
      ["TOTAL", money(bill.total_amount)],
      ["Paid", money(bill.amount_paid)],
      ["Balance", money(Number(bill.total_amount) - Number(bill.amount_paid))],
    ];
    let totalsY = Math.min(lastY - 8, 120);
    for (const [label, value] of totalRows) {
      lastPage.page.drawText(label, { x: totalsX, y: totalsY, size: label === "TOTAL" ? 10 : 8.5, font: label === "TOTAL" ? bold : regular });
      lastPage.page.drawText(value, { x: valuesX, y: totalsY, size: label === "TOTAL" ? 10 : 8.5, font: label === "TOTAL" ? bold : regular });
      totalsY -= 14;
    }
    if (verificationQr) {
      lastPage.page.drawImage(verificationQr, {
        x: lastPage.margin,
        y: 28,
        width: 62,
        height: 62,
      });
      lastPage.page.drawText("DIGITALLY SIGNED", {
        x: lastPage.margin + 70,
        y: 71,
        size: 8,
        font: bold,
        color: rgb(0.06, 0.09, 0.72),
      });
      lastPage.page.drawText("Verify in Shop POS staff app", {
        x: lastPage.margin + 70,
        y: 58,
        size: 7.5,
        font: regular,
        color: rgb(0.35, 0.4, 0.48),
      });
    }
    lastPage.page.drawText(`Payment: ${paymentLabel(bill.payment_status)}`, {
      x: lastPage.margin + (verificationQr ? 70 : 0),
      y: verificationQr ? 42 : 32,
      size: 9,
      font: bold,
      color: bill.payment_status === "PAID" ? rgb(0.05, 0.45, 0.25) : rgb(0.75, 0.2, 0.12),
    });

    const pdfBytes = await output.save();
    const url = URL.createObjectURL(new Blob([pdfBytes], { type: "application/pdf" }));
    if (viewer) viewer.location.href = url;
    else {
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  } catch (error) {
    if (viewer) viewer.close();
    if (error.response?.status === 404) return false;
    throw error;
  }
}
