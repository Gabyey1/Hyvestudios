"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QrCode, ScanLine } from "lucide-react";
import type { CheckInRegistrant } from "@/lib/checkin";

type EventOption = { id: string; name: string; bibEnabled: boolean };
type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

function identifierFromQr(value: string) {
  try {
    const url = new URL(value);
    const parts = url.pathname.split("/").filter(Boolean);
    const ticketIndex = parts.lastIndexOf("ticket");
    if (ticketIndex >= 0 && parts[ticketIndex + 1]) return decodeURIComponent(parts[ticketIndex + 1]);
  } catch { /* A raw invitation token can also be scanned. */ }
  return value.trim();
}

export function QrCheckIn({ eventId, events = [], buttonLabel = "QR check-in" }: { eventId?: string; events?: EventOption[]; buttonLabel?: string }) {
  const [open, setOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [selectedEventId, setSelectedEventId] = useState(eventId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [registrant, setRegistrant] = useState<CheckInRegistrant | null>(null);
  const [bibNumber, setBibNumber] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  const endpoint = eventId ? `/api/admin/events/${encodeURIComponent(eventId)}/check-in` : "/api/admin/check-in";
  const lookup = useCallback(async (rawValue: string) => {
    const clean = identifierFromQr(rawValue);
    if (!clean) return;
    setBusy(true); setError(""); setNotice(""); setRegistrant(null);
    try {
      const body: Record<string, string> = { action: "lookup", identifier: clean };
      if (!eventId && selectedEventId) body.eventId = selectedEventId;
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not find this registrant.");
      setRegistrant(data.registrant);
      setBibNumber(data.registrant.bibNumber ?? "");
      setIdentifier("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not find this registrant.");
    } finally { setBusy(false); }
  }, [endpoint, eventId, selectedEventId]);

  const confirmCheckIn = useCallback(async () => {
    if (!registrant) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const body: Record<string, string> = { action: "check-in", registrantId: registrant.id };
      if (!eventId && selectedEventId) body.eventId = selectedEventId;
      if (registrant.bibEnabled) body.bibNumber = bibNumber;
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not complete check-in.");
      setRegistrant(data.registrant);
      setBibNumber(data.registrant.bibNumber ?? "");
      setNotice(data.alreadyAttended ? "Participant was already checked in. Bib changes were saved." : "Participant checked in successfully.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not complete check-in.");
    } finally { setBusy(false); }
  }, [bibNumber, endpoint, eventId, registrant, selectedEventId]);

  useEffect(() => {
    if (!open || !scanning) return;
    let stopped = false;
    let frame = 0;
    let stream: MediaStream | null = null;
    const video = videoRef.current;

    async function start() {
      const DetectorApi = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
      if (!DetectorApi) {
        setCameraError("Camera QR scanning is unavailable in this browser. Enter a registration reference or bib number below.");
        setScanning(false);
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || !video) {
        setCameraError("Camera access is unavailable. Enter a registration reference or bib number below.");
        setScanning(false);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
        video.srcObject = stream;
        await video.play();
        const detector = new DetectorApi({ formats: ["qr_code"] });
        const scanFrame = async () => {
          if (stopped || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
          try {
            const codes = await detector.detect(video);
            if (codes[0]?.rawValue) {
              setScanning(false);
              void lookup(codes[0].rawValue);
              return;
            }
          } catch { /* Continue while the camera focuses. */ }
          if (!stopped) frame = requestAnimationFrame(scanFrame);
        };
        frame = requestAnimationFrame(scanFrame);
      } catch {
        setCameraError("Camera permission was denied or no camera was found. Enter a registration reference or bib number below.");
        setScanning(false);
      }
    }
    void start();
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
  }, [open, scanning, lookup]);

  function openScanner() {
    setOpen(true); setScanning(true); setCameraError(""); setError(""); setNotice(""); setRegistrant(null);
    if (eventId) setSelectedEventId(eventId);
  }
  function close() { setOpen(false); setScanning(false); setCameraError(""); setError(""); setNotice(""); setRegistrant(null); }

  return <>
    <button className="button button-outline" onClick={openScanner}><ScanLine size={16}/> {buttonLabel}</button>
    {open && <div className="modal-backdrop" onClick={close}><section className="modal-card qr-checkin-modal" role="dialog" aria-modal="true" aria-labelledby="qr-checkin-title" onClick={(event) => event.stopPropagation()}>
      <div className="modal-heading"><div><span className="eyebrow">EVENT CHECK-IN</span><h2 id="qr-checkin-title">Scan and review participant</h2></div><button type="button" className="close-button" aria-label="Close" onClick={close}>×</button></div>
      <p className="modal-intro">Scan the QR or find a registration first. Review the details, assign a bib if enabled, then confirm attendance.</p>
      {!eventId && <label className="checkin-event-picker">Event for bib lookup<select value={selectedEventId} onChange={(event) => setSelectedEventId(event.target.value)}><option value="">All events · QR or reference</option>{events.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><small>Select an event when looking up a bib number.</small></label>}
      <video ref={videoRef} className="checkin-camera" muted playsInline aria-label="QR code camera preview"/>
      {cameraError && <p className="notice notice-error" role="status">{cameraError}</p>}
      {scanning && <p className="small-muted">Point the camera at the participant’s QR code.</p>}
      <form className="checkin-manual" onSubmit={(event) => { event.preventDefault(); void lookup(identifier); }}><label>Ticket QR, reference, or bib number<input value={identifier} onChange={(event) => setIdentifier(event.target.value)} maxLength={300} placeholder="Enter reference or bib"/></label><button className="button button-dark" disabled={busy || !identifier.trim()}>{busy ? "Searching…" : "Find registrant"}</button></form>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {notice && <p className="notice notice-success" role="status">{notice}</p>}
      {registrant && <section className="checkin-registrant"><div className="checkin-result"><QrCode size={19}/><div><strong>{registrant.fullName}</strong><span>{registrant.reference} · {registrant.eventName}</span></div></div><div className="checkin-detail-grid"><span>Email<strong>{registrant.email}</strong></span><span>Contact<strong>{registrant.phone}</strong></span><span>Registration status<strong>{registrant.status}</strong></span><span>Attendance<strong>{registrant.attendance}</strong></span></div>{registrant.bibEnabled ? <label className="checkin-bib-field">Bib number<input value={bibNumber} onChange={(event) => setBibNumber(event.target.value)} maxLength={40} placeholder="Assign a unique bib number"/><small>Bib numbers must be unique within {registrant.eventName}.</small></label> : <p className="small-muted">Bib numbers are disabled for this event.</p>}<a className="small-link" href={`/admin/registrants/${encodeURIComponent(registrant.id)}`}>Open full registrant profile</a><button className="button button-dark checkin-confirm" onClick={() => void confirmCheckIn()} disabled={busy || registrant.status === "Cancelled" || (registrant.attendance === "Attended" && (!registrant.bibEnabled || bibNumber === registrant.bibNumber))}>{busy ? "Saving…" : registrant.attendance === "Attended" ? bibNumber === registrant.bibNumber ? "Already attended" : "Save bib changes" : "Save bib and mark attended"}</button></section>}
      <div className="modal-actions"><button type="button" className="button button-quiet" onClick={close}>Close</button><button type="button" className="button button-outline" onClick={() => { setRegistrant(null); setError(""); setNotice(""); setCameraError(""); setScanning(true); }} disabled={scanning}>Scan next QR</button></div>
    </section></div>}
  </>;
}
