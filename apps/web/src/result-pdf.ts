type ResultReportAttempt = {
  status: string;
  score: number | null;
  maxScore: number | null;
  reason?: string | null;
  endedAt?: string | null;
  test?: { title?: string; passPercent?: number };
  terminationEvidence?: { type: string; createdAt: string; snapshot: string | null }[];
};

export async function createAssessmentReport(a: ResultReportAttempt, candidate: string) {
  const isPending = a.status === "COMPLETED" && a.score === null;
  const score = Number(a.score ?? 0), maxScore = Number(a.maxScore ?? 0);
  const percent = !isPending && maxScore > 0 ? Math.round(score / maxScore * 100) : 0;
  const passPercent = Number(a.test?.passPercent ?? 60);
  const passed = !isPending && a.status === "COMPLETED" && maxScore > 0 && percent >= passPercent;
  const completedDate = new Date(a.endedAt ?? Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
const eventLabels: Record<string, string> = {
  HEAD: "Head or posture position", PHONE: "Phone detected", MULTIPLE: "Multiple people detected",
  NO_FACE: "Face not visible", CAMERA: "Camera or lighting issue"
};
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 16;
  const cardW = pageW - margin * 2;

  // Outer subtle border
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, doc.internal.pageSize.getHeight(), "F");
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, 16, cardW, 255, 4, 4, "S");

  // Corporate navy header banner
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, 16, cardW, 34, 4, 4, "F");
  doc.rect(margin, 38, cardW, 12, "F");

  // Blue accent stripe below header
  doc.setFillColor(37, 99, 235);
  doc.rect(margin, 50, cardW, 2.2, "F");

  // Company logo
  try {
    const res = await fetch("/brand/favicon-180.png");
    if (res.ok) {
      const blob = await res.blob();
      const dataUrl = await new Promise<string>(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(blob);
      });
      if (dataUrl) {
        doc.addImage(dataUrl, "PNG", margin + 8, 22, 21, 21);
      }
    }
  } catch {
    // Proceed without logo if fetch fails
  }

  // Company title & tag
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Neural Gen-AI Networks", margin + 34, 30);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text("GoUp Assessment Platform  |  EduTech Division, Salem", margin + 34, 37);

  doc.setDrawColor(96, 165, 250);
  doc.setFillColor(30, 58, 138);
  doc.roundedRect(pageW - margin - 42, 26, 34, 11, 5.5, 5.5, "FD");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("OFFICIAL RESULT", pageW - margin - 25, 33, { align: "center" });

  // Assessment title
  const title = String(a.test?.title ?? "Assessment");
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(title, margin + 10, 68, { maxWidth: cardW - 20 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text("Candidate Assessment Summary Report", margin + 10, 76);

  // Meta info boxes (2x2)
  const metaGap = 6;
  const boxW = (cardW - 20 - metaGap) / 2;
  const boxH = 20;
  const meta = [
    { label: "CANDIDATE USERNAME", value: candidate, x: margin + 10, y: 88 },
    { label: "DATE", value: completedDate, x: margin + 10 + boxW + metaGap, y: 88 },
    { label: "ASSESSMENT STATUS", value: String(a.status), x: margin + 10, y: 88 + boxH + 6 },
    { label: "PASS THRESHOLD", value: `${passPercent}%`, x: margin + 10 + boxW + metaGap, y: 88 + boxH + 6 }
  ];
  for (const m of meta) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(m.x, m.y, boxW, boxH, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, m.x + 5, m.y + 7);
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(m.value, m.x + 5, m.y + 15);
  }

  // Visual score, percentage and outcome gauges
  const hasScore = a.score !== null && maxScore > 0;
  const terminated = a.status === "TERMINATED";
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const sumY = 144, colW = (cardW - 20) / 3;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin + 10, sumY, cardW - 20, 60, 4, 4, "FD");
  function ring(cx: number, cy: number, radius: number, fraction: number, color: [number, number, number]) {
    doc.setLineWidth(2.2);
    doc.setDrawColor(226, 232, 240);
    doc.circle(cx, cy, radius, "S");
    doc.setDrawColor(...color);
    const steps = Math.round(clamp(fraction) * 100);
    for (let i = 0; i < steps; i++) {
      const a0 = -Math.PI / 2 + i * Math.PI * 2 / 100;
      const a1 = -Math.PI / 2 + (i + 1) * Math.PI * 2 / 100;
      doc.line(cx + radius * Math.cos(a0), cy + radius * Math.sin(a0),
        cx + radius * Math.cos(a1), cy + radius * Math.sin(a1));
    }
    doc.setLineWidth(0.4);
  }
  const centers = [0.5, 1.5, 2.5].map(n => margin + 10 + colW * n);
  const colors: [number, number, number][] = [[37, 99, 235], [8, 145, 178],
    terminated ? [180, 83, 9] : isPending ? [180, 83, 9] : passed ? [22, 163, 74] : [220, 38, 38]];
  const labels = ["SCORE", "PERCENTAGE", "RESULT"];
  const values = [hasScore ? String(score) : "-", hasScore ? percent + "%" : "-", terminated ? "!" : isPending ? "..." : passed ? "OK" : "X"];
  const captions = [hasScore ? "out of " + maxScore : "Not available", hasScore ? "of 100%" : "Not available",
    terminated ? "TERMINATED" : isPending ? "UNDER REVIEW" : passed ? "PASSED" : "NOT PASSED"];
  const fractions = [hasScore ? score / maxScore : 0, hasScore ? percent / 100 : 0, 1];
  centers.forEach((cx, i) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(labels[i], cx, sumY + 9, { align: "center" });
    ring(cx, sumY + 27, 11, fractions[i], colors[i]);
    doc.setTextColor(...colors[i]);
    doc.setFontSize(13);
    doc.text(values[i], cx, sumY + 29, { align: "center" });
    doc.setFontSize(8);
    doc.text(captions[i], cx, sumY + 50, { align: "center" });
  });
  if (terminated) {
    doc.setFillColor(255, 247, 237);
    doc.setDrawColor(254, 215, 170);
    doc.roundedRect(margin + 10, 211, cardW - 20, 28, 3, 3, "FD");
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(154, 52, 18);
    doc.text("TERMINATION REASON", margin + 15, 219);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const latest = a.terminationEvidence?.at(-1);
    const reason = String(a.reason || "Reason not recorded") +
      (a.reason === "Proctoring violation" && latest ? " - " + (eventLabels[latest.type] || latest.type) : "");
    const reasonLines = doc.splitTextToSize(reason, cardW - 30) as string[];
    doc.text(reasonLines.slice(0, 2), margin + 15, 226);
  }

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 246, pageW - margin, 246);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("1st Floor Brindhavanam Building, CC Road, Old Bus Stand, Salem 636001", margin + 10, 257);
  doc.setTextColor(37, 99, 235);
  doc.text("https://genainetworks.in", pageW - margin - 10, 257, { align: "right" });

  if (terminated) {
    const evidence = (Array.isArray(a.terminationEvidence) ? a.terminationEvidence : []) as {
      type: string; createdAt: string; snapshot: string | null;
    }[];
    if (!evidence.length) {
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text("No proctoring snapshot was recorded for this termination.", margin + 10, 241);
    }
    for (const [index, event] of evidence.entries()) {
      doc.addPage();
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(margin, 16, cardW, 28, 4, 4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(255, 255, 255);
      doc.text("Proctoring evidence", margin + 10, 29);
      doc.setFontSize(9);
      doc.text("Recorded event " + (index + 1) + " of " + evidence.length, margin + 10, 37);
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      doc.text(eventLabels[event.type] || event.type, margin + 10, 57);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      const eventDate = new Date(event.createdAt);
      doc.text(Number.isNaN(eventDate.getTime()) ? "Time unavailable" : eventDate.toLocaleString("en-IN"), margin + 10, 65);
      let embedded = false;
      const imageType = event.snapshot?.match(/^data:image\/(jpeg|png);base64,/i)?.[1]?.toUpperCase();
      if (event.snapshot && (imageType === "JPEG" || imageType === "PNG")) {
        try {
          const image = doc.getImageProperties(event.snapshot);
          const scale = Math.min((cardW - 20) / image.width, 160 / image.height);
          const width = image.width * scale, height = image.height * scale;
          doc.addImage(event.snapshot, imageType, (pageW - width) / 2, 76, width, height);
          embedded = true;
        } catch { /* A missing or invalid snapshot is reported below. */ }
      }
      if (!embedded) doc.text("Snapshot unavailable for this event.", margin + 10, 82);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, 250, pageW - margin, 250);
      doc.setFontSize(8);
      doc.text("Assessment result - recorded proctoring evidence", margin + 10, 258);
    }
  }

  return doc;
}
