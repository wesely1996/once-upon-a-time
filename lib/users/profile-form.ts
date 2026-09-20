/** What the profile form shows after a save attempt (a "use server" file may only export actions). */
export interface ProfileFormState {
  status: "idle" | "error";
  message?: string;
  field?: string;
  /** What the person typed, so a refused save loses nothing. */
  values?: Record<string, string>;
}

export const initialProfileFormState: ProfileFormState = { status: "idle" };
