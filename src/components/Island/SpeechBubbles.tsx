// 3D空間上の住人の頭上に追従する吹き出しオーバーレイ
import React from 'react';
import type { SpeechBubbleOverlay } from '../../types/island';

interface SpeechBubblesProps {
  bubbles: SpeechBubbleOverlay[];
}

export const SpeechBubbles: React.FC<SpeechBubblesProps> = ({ bubbles }) => {
  if (bubbles.length === 0) return null;

  return (
    <div className="speech-bubble-layer">
      {bubbles.map((b) => {
        if (!b.visible) return null;
        return (
          <div
            key={`${b.residentId}_${b.text}`}
            className={`speech-bubble emotion-${b.emotion}`}
            style={{
              left: `${b.screenX}px`,
              top: `${b.screenY}px`,
            }}
          >
            <div className="speech-bubble-name">{b.speakerName}</div>
            <div className="speech-bubble-text">{b.text}</div>
          </div>
        );
      })}
    </div>
  );
};
