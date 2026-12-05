import "server-only";
import { z } from "zod";
import { zEmail, zPhone, zText } from "./forms";

export const clientSchema = z.object({
  company_name: zText.required(160, "Client / company name"),
  contact_person: zText.optional(120, "Contact person"),
  email: zEmail,
  phone: zPhone,
  address: zText.optional(500, "Address"),
  notes: zText.optional(5000, "Notes"),
});
