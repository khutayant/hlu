export type AuthUser = {
  id: string;
  /** IdP subject (`sub` from WSO2 access token). */
  idpSubject: string;
  username: string;
  email?: string | null;
  role: string;
};
