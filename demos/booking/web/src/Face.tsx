// Мастера: три простых портрета с разными стрижками
const F: Record<string, React.ReactNode> = {
  lev: <><path d="M20 30h24v14a12 12 0 01-24 0z" fill="#f0b48c" /><path d="M19 36c4 3 6 3 13 3s9 0 13-3v9a13 13 0 01-26 0z" fill="#7a2e14" /><path d="M27 43h10" stroke="#f0b48c" strokeWidth="2.500" strokeLinecap="round" /><path d="M18 31V20c0-9 24-15 30-6 2 4-2 8-4 8v9l-3-7H22z" fill="#7a2e14" /></>,
  dana: <><path d="M14 50V26a18 18 0 0136 0v24z" fill="#151311" /><path d="M22 26h20v18a10 10 0 01-20 0z" fill="#d99a6c" /><path d="M20 30V20h25v10c-6-1-9-3-11-7-3 5-8 7-14 7z" fill="#151311" /><path d="M28 45h8" stroke="#a33a26" strokeWidth="2.500" strokeLinecap="round" /></>,
  timo: <><path d="M21 28h22v16a11 11 0 01-22 0z" fill="#8a5436" /><g fill="#2a1a12"><circle cx="21" cy="24" r="7" /><circle cx="26" cy="16" r="7" /><circle cx="35" cy="14" r="7" /><circle cx="43" cy="19" r="7" /><circle cx="44" cy="26" r="5" /><circle cx="33" cy="21" r="7" /></g><path d="M27 44h10" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" /></>,
};
const BG: Record<string, string> = { lev: '#bfe3d0', dana: '#ffb9a8', timo: '#b9d2ff' };
export const Face = ({ id }: { id: string }) => (
  <svg className="face" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill={BG[id]} />
    <clipPath id={`c-${id}`}><circle cx="32" cy="32" r="32" /></clipPath>
    <g clipPath={`url(#c-${id})`}><path d="M10 66c0-12 10-14 22-14s22 2 22 14z" fill="#151311" />{F[id]}<g fill="#151311"><circle cx="27.500" cy="34" r="1.700" /><circle cx="36.500" cy="34" r="1.700" /></g></g></svg>
);
