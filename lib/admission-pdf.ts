import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export type AdmissionPdfField = {
  section: string;
  label: string;
  value: string;
  fullWidth?: boolean;
};

export type AdmissionPdfAttachment = {
  fileName: string;
  documentType: string;
  mimeType: string;
  bytes: Uint8Array;
};

const CANVAS_WIDTH = 1240;
const CANVAS_HEIGHT = 1754;
const PDF_WIDTH = 595.28;
const PDF_HEIGHT = 841.89;

function bytesBlob(bytes: Uint8Array, mimeType: string): Blob {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: mimeType });
}

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return ["—"];
  const wrappedWords = words.flatMap((word) => {
    if (context.measureText(word).width <= maxWidth) return [word];
    const parts: string[] = [];
    let part = "";
    for (const character of word) {
      if (part && context.measureText(part + character).width > maxWidth) {
        parts.push(part);
        part = character;
      } else {
        part += character;
      }
    }
    if (part) parts.push(part);
    return parts;
  });
  const lines: string[] = [];
  let line = "";
  for (const word of wrappedWords) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function makePageCanvas(): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = window.document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the admission PDF.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  return { canvas, context };
}

function drawHeader(context: CanvasRenderingContext2D, schoolName: string, title: string) {
  context.fillStyle = "#143b2e";
  context.fillRect(0, 0, CANVAS_WIDTH, 16);
  context.fillStyle = "#143b2e";
  context.textAlign = "center";
  context.font = "700 34px Arial, sans-serif";
  context.fillText(schoolName, 620, 92, 700);
  context.font = "700 26px Arial, sans-serif";
  context.fillText(title, 620, 142, 700);
  context.fillStyle = "#61746a";
  context.font = "18px Arial, sans-serif";
  context.fillText("Prayas Adhyayan Chakra", 620, 176);
  context.strokeStyle = "#cfd9d1";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(86, 294);
  context.lineTo(CANVAS_WIDTH - 86, 294);
  context.stroke();
  context.textAlign = "left";
}

async function loadLogo(context: CanvasRenderingContext2D, logoUrl: string) {
  const response = await fetch(logoUrl);
  if (!response.ok) throw new Error("The school logo could not be loaded for the PDF.");
  const image = await createImageBitmap(await response.blob());
  const maxWidth = 150;
  const maxHeight = 120;
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, 86, 38 + (120 - height) / 2, width, height);
  image.close();
}

async function drawPhotograph(context: CanvasRenderingContext2D, photograph?: AdmissionPdfAttachment) {
  const width = 207;
  const height = 265;
  const x = CANVAS_WIDTH - 86 - width;
  const y = 20;
  context.fillStyle = "#ffffff";
  context.fillRect(x, y, width, height);
  context.strokeStyle = "#34483b";
  context.lineWidth = 3;
  context.strokeRect(x, y, width, height);
  if (!photograph) {
    context.fillStyle = "#61746a";
    context.textAlign = "center";
    context.font = "15px Arial, sans-serif";
    context.fillText("Photograph", x + width / 2, y + height / 2);
    context.textAlign = "left";
    return;
  }
  const image = await createImageBitmap(bytesBlob(photograph.bytes, photograph.mimeType));
  const scale = Math.max(width / image.width, height / image.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  context.save();
  context.beginPath();
  context.rect(x + 2, y + 2, width - 4, height - 4);
  context.clip();
  context.drawImage(
    image,
    (image.width - sourceWidth) / 2,
    (image.height - sourceHeight) / 2,
    sourceWidth,
    sourceHeight,
    x + 2,
    y + 2,
    width - 4,
    height - 4,
  );
  context.restore();
  image.close();
}

function drawSignatures(context: CanvasRenderingContext2D, scale = 1, y = 1590) {
  context.strokeStyle = "#68786e";
  context.lineWidth = 2;
  for (const x of [100, 670]) {
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 420, y);
    context.stroke();
  }
  context.fillStyle = "#34483b";
  context.textAlign = "center";
  context.font = `${20 * scale}px Arial, sans-serif`;
  context.fillText("Parent / Guardian Signature", 310, y + 38 * scale);
  context.fillText("Head of Institution · Seal & Signature", 880, y + 38 * scale);
  context.textAlign = "left";
  context.fillStyle = "#819087";
  context.font = "15px Arial, sans-serif";
  context.fillText("Private school record", 86, CANVAS_HEIGHT - 54);
}

function drawFields(context: CanvasRenderingContext2D, fields: AdmissionPdfField[], startY: number, scale = 1): number {
  let y = startY;
  context.textAlign = "left";
  const left = 86;
  const rowWidth = CANVAS_WIDTH - left * 2;
  const columnGap = 14 * scale;
  const cellWidth = (rowWidth - columnGap) / 2;
  const sectionHeight = 31 * scale;
  const rowGap = 6 * scale;
  const cellPadding = 10 * scale;
  let currentSection = "";
  const drawCell = (field: AdmissionPdfField, x: number, width: number, top: number) => {
    const labelWidth = Math.min(width * 0.38, (field.fullWidth ? 230 : 180) * scale);
    context.font = `${13 * scale}px Arial, sans-serif`;
    const labelLines = wrapText(context, field.label, labelWidth - cellPadding * 2);
    context.font = `${18 * scale}px Arial, sans-serif`;
    const valueLines = wrapText(
      context,
      field.value || "—",
      width - labelWidth - cellPadding * 2,
    );
    const contentLines = Math.max(labelLines.length * 16, valueLines.length * 21);
    const height = Math.max(45 * scale, contentLines + cellPadding * 2);
    context.fillStyle = "#ffffff";
    context.fillRect(x, top, width, height);
    context.strokeStyle = "#d4ddd6";
    context.lineWidth = 1.5;
    context.strokeRect(x, top, width, height);
    context.fillStyle = "#53665b";
    context.font = `700 ${12 * scale}px Arial, sans-serif`;
    const labelStart = top + (height - labelLines.length * 16 * scale) / 2 + 12 * scale;
    labelLines.forEach((line, index) => context.fillText(line, x + cellPadding, labelStart + index * 16 * scale));
    context.fillStyle = "#1f2c24";
    context.font = `${18 * scale}px Arial, sans-serif`;
    const valueStart = top + (height - valueLines.length * 21 * scale) / 2 + 14 * scale;
    valueLines.forEach((line, index) => context.fillText(
      line,
      x + labelWidth + cellPadding,
      valueStart + index * 21 * scale,
      width - labelWidth - cellPadding * 2,
    ));
    return height;
  };

  const visibleFields = fields.filter((field) => field.value.trim().length > 0);
  for (let index = 0; index < visibleFields.length;) {
    const field = visibleFields[index];
    if (field.section !== currentSection) {
      context.fillStyle = "#143b2e";
      context.fillRect(left, y, rowWidth, sectionHeight);
      context.fillStyle = "#ffffff";
      context.font = `700 ${14 * scale}px Arial, sans-serif`;
      context.fillText(field.section.toUpperCase(), left + cellPadding, y + 21 * scale);
      y += sectionHeight;
      currentSection = field.section;
    }
    if (field.fullWidth) {
      y += drawCell(field, left, rowWidth, y) + rowGap;
      index += 1;
      continue;
    }
    const next = visibleFields[index + 1];
    if (next && next.section === field.section && !next.fullWidth) {
      const height = Math.max(
        drawCell(field, left, cellWidth, y),
        drawCell(next, left + cellWidth + columnGap, cellWidth, y),
      );
      y += height + rowGap;
      index += 2;
    } else {
      y += drawCell(field, left, cellWidth, y) + rowGap;
      index += 1;
    }
  }
  return y;
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Could not render a page in the admission PDF."));
    }, "image/png");
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function createAdmissionPdf({
  schoolName,
  logoUrl,
  title = "SCHOOL ADMISSION FORM",
  fields,
  attachments,
  photograph,
}: {
  schoolName: string;
  logoUrl?: string;
  title?: string;
  fields: AdmissionPdfField[];
  attachments: AdmissionPdfAttachment[];
  photograph?: AdmissionPdfAttachment;
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${title} - ${schoolName}`);
  pdf.setAuthor("Prayas Adhyayan Chakra");
  pdf.setSubject("School admission application");
  const studentPhoto = photograph ?? attachments.find((attachment) => attachment.documentType === "photograph");
  const supportingDocuments = attachments.filter((attachment) => attachment.documentType !== "photograph");
  let formScale = 1;
  let formCanvas: HTMLCanvasElement | null = null;
  let formContext: CanvasRenderingContext2D | null = null;
  let formEndY = 0;
  for (const scale of [1, 0.92, 0.84]) {
    const rendered = makePageCanvas();
    formCanvas = rendered.canvas;
    formContext = rendered.context;
    drawHeader(formContext, schoolName, title);
    if (logoUrl) await loadLogo(formContext, logoUrl);
    await drawPhotograph(formContext, studentPhoto);
    formEndY = drawFields(formContext, fields, 306, scale);
    formScale = scale;
    if (formEndY <= 1570) break;
  }
  if (!formCanvas || !formContext || formEndY > 1570) {
    throw new Error("The admission details could not fit on a single A4 page.");
  }
  drawSignatures(formContext, formScale, Math.max(1590, formEndY + 36 * formScale));
  const formImage = await pdf.embedPng(await canvasToPngBytes(formCanvas));
  const formPage = pdf.addPage([PDF_WIDTH, PDF_HEIGHT]);
  formPage.drawImage(formImage, { x: 0, y: 0, width: PDF_WIDTH, height: PDF_HEIGHT });

  for (const attachment of supportingDocuments) {
    const fileType = attachment.mimeType.toLowerCase();
    if (fileType === "application/pdf" || attachment.fileName.toLowerCase().endsWith(".pdf")) {
      const sourcePages = await pdf.embedPdf(attachment.bytes);
      const font = await pdf.embedFont(StandardFonts.HelveticaBold);
      sourcePages.forEach((sourcePage, index) => {
        const page = pdf.addPage([PDF_WIDTH, PDF_HEIGHT]);
        page.drawText(
          `ATTACHMENT - ${attachment.documentType.replaceAll("_", " ").toUpperCase()}${index ? ` (${index + 1})` : ""}`,
          { x: 42, y: PDF_HEIGHT - 32, size: 10, font, color: rgb(0.08, 0.23, 0.18), maxWidth: PDF_WIDTH - 84 },
        );
        const maxWidth = PDF_WIDTH - 84;
        const maxHeight = PDF_HEIGHT - 84;
        const scale = Math.min(maxWidth / sourcePage.width, maxHeight / sourcePage.height);
        const width = sourcePage.width * scale;
        const height = sourcePage.height * scale;
        page.drawPage(sourcePage, {
          x: (PDF_WIDTH - width) / 2,
          y: (PDF_HEIGHT - 52 - height) / 2,
          width,
          height,
        });
      });
      continue;
    }

    const image = fileType === "image/png" || attachment.fileName.toLowerCase().endsWith(".png")
      ? await pdf.embedPng(attachment.bytes)
      : fileType === "image/jpeg" || fileType === "image/jpg"
        || /\.(jpe?g)$/i.test(attachment.fileName)
        ? await pdf.embedJpg(attachment.bytes)
        : null;
    if (!image) throw new Error(`Unsupported file type for ${attachment.documentType}.`);
    const page = pdf.addPage([PDF_WIDTH, PDF_HEIGHT]);
    const font = await pdf.embedFont(StandardFonts.HelveticaBold);
    const label = `ATTACHMENT - ${attachment.documentType.replaceAll("_", " ").toUpperCase()}`;
    page.drawText(label, {
      x: 42,
      y: PDF_HEIGHT - 42,
      size: 12,
      font,
      color: rgb(0.08, 0.23, 0.18),
      maxWidth: PDF_WIDTH - 84,
    });
    const maxWidth = PDF_WIDTH - 84;
    const maxHeight = PDF_HEIGHT - 100;
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    page.drawImage(image, {
      x: (PDF_WIDTH - width) / 2,
      y: (PDF_HEIGHT - 56 - height) / 2,
      width,
      height,
    });
  }

  return pdf.save();
}
