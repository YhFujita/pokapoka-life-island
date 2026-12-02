// 住人リスト切替・新規追加・ランダム・複製・削除バー
import React from 'react';
import { Copy, Dice5, Plus, Trash2 } from 'lucide-react';
import { getPersonalityMeta } from '../../data/styleOptions';
import type { ResidentData } from '../../types/character';

interface ResidentListBarProps {
  residents: ResidentData[];
  selectedId: string;
  onSelect: (id: string) => void;
  onAddNew: () => void;
  onRandomizeSelected: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export const ResidentListBar: React.FC<ResidentListBarProps> = ({
  residents,
  selectedId,
  onSelect,
  onAddNew,
  onRandomizeSelected,
  onDuplicate,
  onDelete,
}) => {
  return (
    <div className="resident-list-bar">
      <div className="resident-pills">
        {residents.map((r) => {
          const meta = getPersonalityMeta(r.personality.type);
          const active = r.id === selectedId;
          return (
            <button
              key={r.id}
              type="button"
              className={`resident-pill ${active ? 'active' : ''}`}
              onClick={() => onSelect(r.id)}
            >
              <span
                className="resident-avatar-dot"
                style={{
                  backgroundColor: r.body.skinColor,
                  borderColor: r.outfit.primaryColor,
                }}
              />
              <span className="resident-pill-name">{r.name}</span>
              <span className="resident-pill-tag" style={{ backgroundColor: meta.badgeColor }}>
                {meta.label.slice(0, 4)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="resident-bar-actions">
        <button type="button" className="action-btn primary" onClick={onAddNew}>
          <Plus size={15} /> 新規住人
        </button>
        <button type="button" className="action-btn" onClick={onRandomizeSelected} title="この住人の見た目をランダム生成">
          <Dice5 size={15} /> おまかせ見た目
        </button>
        <button type="button" className="action-btn" onClick={() => onDuplicate(selectedId)} title="選択中の住人を複製">
          <Copy size={15} /> 複製
        </button>
        <button
          type="button"
          className="action-btn danger"
          onClick={() => onDelete(selectedId)}
          disabled={residents.length <= 1}
          title="選択中の住人を削除"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
};
