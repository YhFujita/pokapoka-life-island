// Phase 1 キャラメイクスタジオ画面
import React from 'react';
import { createRandomResident } from '../../data/presets';
import type { ResidentData } from '../../types/character';
import type { SpeechSettings } from '../../types/island';
import { EditorPanel } from './EditorPanel';
import { ResidentListBar } from './ResidentListBar';
import { StudioCanvas3D } from './StudioCanvas3D';

interface StudioViewProps {
  residents: ResidentData[];
  selectedResident: ResidentData | null;
  speechSettings: SpeechSettings;
  lightweightMode: boolean;
  onChangeSpeechSettings: (patch: Partial<SpeechSettings>) => void;
  onSelectResident: (id: string) => void;
  onUpdateResident: (updated: ResidentData) => void;
  onAddResident: () => void;
  onDuplicateResident: (id: string) => void;
  onDeleteResident: (id: string) => void;
}

export const StudioView: React.FC<StudioViewProps> = ({
  residents,
  selectedResident,
  speechSettings,
  lightweightMode,
  onChangeSpeechSettings,
  onSelectResident,
  onUpdateResident,
  onAddResident,
  onDuplicateResident,
  onDeleteResident,
}) => {
  if (!selectedResident) {
    return <div className="empty-state">住人がいません。「新規住人」ボタンから追加してください。</div>;
  }

  const handleRandomizeLook = () => {
    const rnd = createRandomResident(residents.length);
    onUpdateResident({
      ...selectedResident,
      body: rnd.body,
      hair: rnd.hair,
      outfit: rnd.outfit,
      face: rnd.face,
      facePaintDataUrl: null,
    });
  };

  return (
    <div className="studio-container">
      <ResidentListBar
        residents={residents}
        selectedId={selectedResident.id}
        onSelect={onSelectResident}
        onAddNew={onAddResident}
        onRandomizeSelected={handleRandomizeLook}
        onDuplicate={onDuplicateResident}
        onDelete={onDeleteResident}
      />

      <div className="studio-main-grid">
        <StudioCanvas3D
          resident={selectedResident}
          speechSettings={speechSettings}
          lightweightMode={lightweightMode}
        />
        <EditorPanel
          resident={selectedResident}
          speechSettings={speechSettings}
          onChangeSpeechSettings={onChangeSpeechSettings}
          onChange={onUpdateResident}
        />
      </div>
    </div>
  );
};
