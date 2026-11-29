// Who runs the game, in one place — every legal page reads from here (2026-11-16).
// The name, number and address are the ones printed on the box ("tunga box latest").
export const COMPANY = {
  name: "Playable Games",
  udyam: "UDYAM-MH-18-0510477",
  address: ["402, Oasis Building, Bhakti Park", "Wadala (E), Mumbai 400037", "Maharashtra, India"],
  site: "https://www.playablegames.in",
  instagram: "@playablegames.in",
  /** ⚠ the owner confirms these two before they are shown: the person who answers complaints, and the address to write to */
  grievanceOfficer: "Chirag Bolar",
  phone: "+91 89284 66864",
  email: "business@playablegames.in",
};

/** bump when the Terms of use or Privacy change in a way players must agree to again */
export const TERMS_VERSION = 2; // 2 = Play to Pay: free Bale box, optional Google sign-in (2026-11-29)
export const UPDATED = "29 November 2026";
/** India's data law (DPDP Act 2023) treats anyone under 18 as a child */
export const ADULT_AGE = 18;
