export type AnswerValue = string | string[] | { name: string; url: string };

export type AnswerSnapshot = {
  questionId: string;
  question: string;
  type: string;
  options?: string[];
  required?: boolean;
  answer: AnswerValue;
};

export type WaiverResponseSnapshot = {
  waiverId: string;
  title: string;
  version: string;
  text: string;
  accepted: boolean;
  acceptedAt: string | null;
};

export type Registrant = {
  id: string;
  reference: string;
  eventId: string;
  eventName: string;
  eventDate: string;
  venue: string;
  bibEnabled: boolean;
  fullName: string;
  email: string;
  phone: string;
  bibNumber: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  registeredAt: string;
  status: "Confirmed" | "Pending" | "Cancelled";
  attendance: "Not attended" | "Attended";
  invitationToken: string;
  answers: AnswerSnapshot[];
  waiverAccepted: boolean;
  waiverVersion: string;
  waiverAcceptedAt: string | null;
  signature: string;
  waiverResponses: WaiverResponseSnapshot[];
  notes: { id: string; note: string; adminEmail: string; createdAt: string }[];
  history: { id: string; action: string; fields: string[]; adminEmail: string; createdAt: string }[];
};
