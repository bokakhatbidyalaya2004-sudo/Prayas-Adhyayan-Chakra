import { PDFDocument } from "pdf-lib";

type AdmitCardData = {
  examName: string;
  examStartDate: string;
  examEndDate: string;
  feeCutoffMonth: string;
  schoolName: string;
  schoolLogoUrl: string;
  signatureUrl?: string;
  student: {
    studentCode: string;
    fullName: string;
    dateOfBirth: string;
    phone: string;
    guardianName: string;
    guardianPhone: string;
    rollNumber: string;
    className: string;
    sectionName: string;
  };
  photoUrl?: string | null;
};

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const CARD_HEIGHT = PAGE_HEIGHT / 2;
const CONTENT_X = 64;
const CONTENT_WIDTH = 1112;
const PHOTO_WIDTH = 150;
const PHOTO_HEIGHT = 188;

function dateLabel(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function monthYearLabel(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

async function loadImage(url: string): Promise<ImageBitmap> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("A required admit-card image could not be loaded.");
  return await createImageBitmap(await response.blob());
}

function drawImageContain(
  context: CanvasRenderingContext2D,
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.min(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  context.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawCard(
  context: CanvasRenderingContext2D,
  data: AdmitCardData,
  offsetY: number,
  prayasLogo: ImageBitmap,
  schoolLogo: ImageBitmap,
  photo?: ImageBitmap,
  signature?: ImageBitmap,
) {
  const left = 44;
  const right = PAGE_WIDTH - 44;
  const top = offsetY + 20;
  const bottom = offsetY + CARD_HEIGHT - 20;

  context.fillStyle = "#ffffff";
  context.fillRect(0, offsetY, PAGE_WIDTH, CARD_HEIGHT);
  context.strokeStyle = "#9eaaa2";
  context.lineWidth = 2;
  context.strokeRect(left, top, right - left, bottom - top);
  context.fillStyle = "#143b2e";
  context.fillRect(left, top, right - left, 10);

  drawImageContain(context, prayasLogo, 65, offsetY + 47, 105, 105);
  drawImageContain(context, schoolLogo, PAGE_WIDTH - 170, offsetY + 47, 105, 105);

  context.textAlign = "center";
  context.fillStyle = "#143b2e";
  context.font = "700 24px Arial, sans-serif";
  context.fillText("PRAYAS ADHYAYAN CHAKRA", PAGE_WIDTH / 2, offsetY + 75, 730);
  context.font = "700 32px Arial, sans-serif";
  context.fillText(data.schoolName, PAGE_WIDTH / 2, offsetY + 116, 730);
  context.fillStyle = "#b91c1c";
  context.font = "700 23px Arial, sans-serif";
  context.fillText("ADMIT CARD", PAGE_WIDTH / 2, offsetY + 153);
  context.fillStyle = "#61746a";
  context.font = "18px Arial, sans-serif";
  context.fillText(data.examName, PAGE_WIDTH / 2, offsetY + 180, 730);
  context.strokeStyle = "#cfd9d1";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(left + 18, offsetY + 196);
  context.lineTo(right - 18, offsetY + 196);
  context.stroke();

  const fields: Array<[string, string]> = [
    ["Student name", data.student.fullName],
    ["Student ID", data.student.studentCode],
    ["Class / section", `${data.student.className} / ${data.student.sectionName}`],
    ["Roll number", data.student.rollNumber],
    ["Date of birth", dateLabel(data.student.dateOfBirth)],
    ["Student phone", data.student.phone],
    ["Guardian", data.student.guardianName],
    ["Guardian phone", data.student.guardianPhone],
  ];
  const fieldX = CONTENT_X + PHOTO_WIDTH + 24;
  const fieldWidth = CONTENT_WIDTH - PHOTO_WIDTH - 24;
  const rowY = offsetY + 214;
  const rowHeight = 66;
  const rowGap = 8;
  const columnGap = 12;
  const cellWidth = (fieldWidth - columnGap) / 2;
  const rowCount = Math.ceil(fields.length / 2);
  const rowsHeight = rowCount * rowHeight + (rowCount - 1) * rowGap;
  context.textAlign = "left";
  for (let index = 0; index < fields.length; index += 2) {
    const rowIndex = Math.floor(index / 2);
    const y = rowY + rowIndex * (rowHeight + rowGap);
    for (let column = 0; column < 2; column += 1) {
      const field = fields[index + column];
      if (!field) continue;
      const x = fieldX + column * (cellWidth + columnGap);
      context.fillStyle = rowIndex % 2 ? "#ffffff" : "#f7f9f7";
      context.fillRect(x, y, cellWidth, rowHeight);
      context.strokeStyle = "#d4ddd6";
      context.lineWidth = 1;
      context.strokeRect(x, y, cellWidth, rowHeight);
      context.fillStyle = "#53665b";
      context.font = "700 14px Arial, sans-serif";
      context.fillText(field[0].toUpperCase(), x + 12, y + 23, cellWidth - 24);
      context.fillStyle = "#1f2c24";
      context.font = "700 19px Arial, sans-serif";
      context.fillText(field[1] || "—", x + 12, y + 50, cellWidth - 24);
    }
  }

  const photoX = CONTENT_X;
  const photoY = rowY + (rowsHeight - PHOTO_HEIGHT) / 2;
  const photoWidth = PHOTO_WIDTH;
  const photoHeight = PHOTO_HEIGHT;
  context.fillStyle = "#f7f9f7";
  context.fillRect(photoX, photoY, photoWidth, photoHeight);
  context.strokeStyle = "#34483b";
  context.lineWidth = 2;
  context.strokeRect(photoX, photoY, photoWidth, photoHeight);
  if (photo) {
    context.save();
    context.beginPath();
    context.rect(photoX + 3, photoY + 3, photoWidth - 6, photoHeight - 6);
    context.clip();
    const scale = Math.max((photoWidth - 6) / photo.width, (photoHeight - 6) / photo.height);
    const sourceWidth = (photoWidth - 6) / scale;
    const sourceHeight = (photoHeight - 6) / scale;
    context.drawImage(
      photo,
      (photo.width - sourceWidth) / 2,
      (photo.height - sourceHeight) / 2,
      sourceWidth,
      sourceHeight,
      photoX + 3,
      photoY + 3,
      photoWidth - 6,
      photoHeight - 6,
    );
    context.restore();
  } else {
    context.textAlign = "center";
    context.fillStyle = "#61746a";
    context.font = "16px Arial, sans-serif";
    context.fillText("Student photograph", photoX + photoWidth / 2, photoY + photoHeight / 2);
  }

  const examY = offsetY + 584;
  const detailsColumnWidth = CONTENT_WIDTH / 2;
  context.fillStyle = "#143b2e";
  context.fillRect(CONTENT_X, examY, CONTENT_WIDTH, 34);
  context.fillStyle = "#ffffff";
  context.textAlign = "left";
  context.font = "700 15px Arial, sans-serif";
  context.fillText("EXAMINATION DETAILS", CONTENT_X + 12, examY + 23);
  context.fillStyle = "#f7f9f7";
  context.fillRect(CONTENT_X, examY + 34, CONTENT_WIDTH, 68);
  context.strokeStyle = "#d4ddd6";
  context.strokeRect(CONTENT_X, examY + 34, CONTENT_WIDTH, 68);
  context.beginPath();
  context.moveTo(CONTENT_X + detailsColumnWidth, examY + 34);
  context.lineTo(CONTENT_X + detailsColumnWidth, examY + 102);
  context.stroke();
  context.fillStyle = "#53665b";
  context.font = "700 14px Arial, sans-serif";
  context.fillText("EXAM DATES", CONTENT_X + 12, examY + 55);
  context.fillText("FEES PAID THROUGH", CONTENT_X + detailsColumnWidth + 12, examY + 55);
  context.fillStyle = "#1f2c24";
  context.font = "700 17px Arial, sans-serif";
  context.fillText(`${dateLabel(data.examStartDate)} – ${dateLabel(data.examEndDate)}`, CONTENT_X + 12, examY + 84, detailsColumnWidth - 24);
  context.fillText(monthYearLabel(data.feeCutoffMonth), CONTENT_X + detailsColumnWidth + 12, examY + 84, detailsColumnWidth - 24);

  const signatureY = offsetY + 770;
  if (signature) {
    drawImageContain(context, signature, 941, signatureY - 58, 210, 48);
  }
  context.strokeStyle = "#68786e";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(CONTENT_X + CONTENT_WIDTH - 260, signatureY);
  context.lineTo(CONTENT_X + CONTENT_WIDTH, signatureY);
  context.stroke();
  context.textAlign = "center";
  context.fillStyle = "#34483b";
  context.font = "700 15px Arial, sans-serif";
  context.fillText("Head of Institution", CONTENT_X + CONTENT_WIDTH - 130, signatureY + 23);
  context.font = "13px Arial, sans-serif";
  context.fillText("Signature", CONTENT_X + CONTENT_WIDTH - 130, signatureY + 42);
  context.textAlign = "left";
  context.fillStyle = "#819087";
  context.font = "12px Arial, sans-serif";
  context.fillText("Carry this admit card to the examination.", CONTENT_X, offsetY + 818);
}

export async function createAdmitCardPdf(data: AdmitCardData): Promise<Uint8Array> {
  const { student, photoUrl, ...schedule } = data;
  return await createSelectedAdmitCardsPdf(schedule, [
    { student, photoUrl },
    { student, photoUrl },
  ]);
}

export async function createSelectedAdmitCardsPdf(
  schedule: Omit<AdmitCardData, "student" | "photoUrl">,
  students: Array<Pick<AdmitCardData, "student" | "photoUrl">>,
): Promise<Uint8Array> {
  if (!students.length) throw new Error("Select at least one eligible student.");

  const canvas = document.createElement("canvas");
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the admit card.");

  const prayasLogo = await loadImage("/images/Prayas/logo.jpg");
  let schoolLogo: ImageBitmap | undefined;
  let signature: ImageBitmap | undefined;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${schedule.examName} - Admit Cards`);
  pdf.setAuthor("Prayas Adhyayan Chakra");
  pdf.setSubject("Two-up A4 school examination admit cards");

  try {
    schoolLogo = await loadImage(schedule.schoolLogoUrl);
    signature = schedule.signatureUrl ? await loadImage(schedule.signatureUrl) : undefined;

    for (let index = 0; index < students.length; index += 2) {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);

      for (let cardIndex = 0; cardIndex < 2; cardIndex += 1) {
        const selected = students[index + cardIndex];
        if (!selected) continue;

        let photo: ImageBitmap | undefined;
        if (selected.photoUrl) {
          try {
            photo = await loadImage(selected.photoUrl);
          } catch {
            photo = undefined;
          }
        }
        drawCard(context, { ...schedule, ...selected }, cardIndex * CARD_HEIGHT, prayasLogo, schoolLogo, photo, signature);
        photo?.close();
      }

      context.save();
      context.setLineDash([12, 10]);
      context.strokeStyle = "#819087";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(40, CARD_HEIGHT);
      context.lineTo(PAGE_WIDTH - 40, CARD_HEIGHT);
      context.stroke();
      context.restore();

      const pageBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => blob
          ? resolve(blob)
          : reject(new Error("Could not render the admit cards.")), "image/jpeg", 0.94);
      });
      const pageImage = await pdf.embedJpg(await pageBlob.arrayBuffer());
      const page = pdf.addPage([595.28, 841.89]);
      page.drawImage(pageImage, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
  } finally {
    prayasLogo.close();
    schoolLogo?.close();
    signature?.close();
  }

  return await pdf.save();
}
