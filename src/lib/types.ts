export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  provider?: "email" | "google";
  createdAt: string;
  preferences?: {
    theme?: "light" | "dark" | "system";
    answerLength?: "concise" | "detailed";
    tone?: "default" | "formal" | "casual";
  };
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  model?: string;
  rating?: "up" | "down" | null;
  bookmarked?: boolean;
  attachments?: { type: "image"; url: string; mimeType: string }[];
}

export interface Conversation {
  id: string;
  userId: string | null; // null = guest
  title: string;
  model?: string;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
}

export interface Session {
  token: string;
  userId: string;
  expiresAt: string;
}

export interface PasswordReset {
  token: string;
  userId: string;
  expiresAt: string;
  used: boolean;
}

export interface EmailCode {
  email: string;
  codeHash: string;
  purpose: "login" | "signup";
  name?: string;
  passwordHash?: string;
  expiresAt: string;
  attempts: number;
}

export interface Database {
  users: User[];
  sessions: Session[];
  conversations: Conversation[];
  passwordResets: PasswordReset[];
  emailCodes: EmailCode[];
}
