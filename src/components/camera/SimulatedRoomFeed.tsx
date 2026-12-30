/** Drawn demo feed: an older adult with a cane walking around a room of the house. */
export type Room = 'living' | 'kitchen' | 'bedroom' | 'hallway';

const FURNITURE: Record<Room, JSX.Element> = {
  living: (
    <g>
      <rect x="20" y="92" width="92" height="40" rx="8" fill="#7c5c46" />
      <rect x="28" y="106" width="76" height="20" rx="5" fill="#9a765c" />
      <rect x="236" y="56" width="62" height="40" rx="3" fill="#20242b" />
      <rect x="230" y="98" width="74" height="26" fill="#5b4636" />
    </g>
  ),
  kitchen: (
    <g>
      <rect x="14" y="88" width="150" height="46" fill="#8d9aa5" />
      <rect x="14" y="30" width="110" height="30" fill="#6f7f8c" />
      <rect x="252" y="42" width="46" height="94" rx="3" fill="#cfd6dc" />
      <circle cx="52" cy="90" r="7" fill="#333" />
    </g>
  ),
  bedroom: (
    <g>
      <rect x="18" y="80" width="14" height="58" fill="#6b4f3a" />
      <rect x="30" y="104" width="112" height="34" rx="4" fill="#b7c4d6" />
      <rect x="36" y="96" width="32" height="14" rx="6" fill="#eef1f6" />
      <rect x="244" y="50" width="50" height="86" fill="#7c5c46" />
    </g>
  ),
  hallway: (
    <g>
      <rect x="34" y="42" width="48" height="94" fill="#6b4f3a" />
      <rect x="238" y="42" width="48" height="94" fill="#6b4f3a" />
      <rect x="140" y="50" width="40" height="30" fill="#c9a36a" />
      <circle cx="73" cy="90" r="3" fill="#ddd" />
    </g>
  ),
};

const SimulatedRoomFeed = ({ room }: { room: Room }) => (
  <svg viewBox="0 0 320 180" className="w-full h-full" role="img" aria-label="Demo camera feed">
    <rect width="320" height="136" fill="#d9d2c5" />
    <rect y="136" width="320" height="44" fill="#a98f6f" />
    {FURNITURE[room]}
    <g>
      {/* Walks across the room and back, turning to face the way they are going. */}
      <animateTransform attributeName="transform" type="translate" values="90 0;220 0;90 0" dur="16s" repeatCount="indefinite" />
      <g>
        <animateTransform attributeName="transform" type="scale" values="1 1;-1 1" keyTimes="0;0.5" calcMode="discrete" dur="16s" repeatCount="indefinite" />
        <g stroke="#2f3640" strokeWidth="6" strokeLinecap="round">
          <line x1="0" y1="124" x2="-7" y2="154">
            <animate attributeName="x2" values="-9;9;-9" dur="1.4s" repeatCount="indefinite" />
          </line>
          <line x1="0" y1="124" x2="7" y2="154">
            <animate attributeName="x2" values="9;-9;9" dur="1.4s" repeatCount="indefinite" />
          </line>
        </g>
        {/* Slightly stooped back */}
        <path d="M0 124 Q-4 102 6 88" stroke="#3d6c8f" strokeWidth="15" strokeLinecap="round" fill="none" />
        <circle cx="12" cy="74" r="10" fill="#e3b596" />
        <path d="M2 74 Q3 61 15 64 Q9 66 7 78 Z" fill="#e8e8e8" />
        <line x1="4" y1="96" x2="19" y2="115" stroke="#3d6c8f" strokeWidth="6" strokeLinecap="round" />
        <path d="M19 113 L23 156" stroke="#4a3426" strokeWidth="3" strokeLinecap="round" />
      </g>
    </g>
  </svg>
);

export default SimulatedRoomFeed;
