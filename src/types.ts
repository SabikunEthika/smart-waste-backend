export type Role = "ADMIN" | "OPERATOR" | "CUSTOMER";
export type RequestStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "SCHEDULED" | "COLLECTED" | "AWAITING_PAYMENT" | "PAID" | "COMPLETED" | "CANCELLED";
export type PaymentStatus = "UNPAID" | "PENDING" | "PAID" | "FAILED";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}
