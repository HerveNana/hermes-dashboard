import { useRef } from 'react';
import { Upload } from 'lucide-react';
import type { HermesData } from '../types/hermes';
import { normalizeHermesData } from '../utils/normalizer';

interface Props { onLoad: (data: HermesData) => void; }

export default function JsonLoader({ onLoad }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const raw = JSON.parse(e.target?.result as string);
        const data = normalizeHermesData(raw);
        onLoad(data);
      } catch (err) {
        alert('Fichier JSON invalide. Vérifiez le format HERMES.\n' + String(err));
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={e => e.preventDefault()}
      className="border-2 border-dashed border-indigo-200 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors"
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
      />
      <Upload size={32} className="mx-auto mb-3 text-indigo-400" />
      <p className="text-gray-600 font-medium">Charger un fichier JSON HERMES</p>
      <p className="text-sm text-gray-400 mt-1">Glisser-déposer ou cliquer pour sélectionner</p>
      <p className="text-xs text-gray-300 mt-3">Compatible tous formats HERMES (v1, v2, emploi.json)</p>
    </div>
  );
}
