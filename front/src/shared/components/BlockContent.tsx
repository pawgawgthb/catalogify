import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { safeImage, values, type Block, type Row } from '../../domain/model';
export function BlockContent({ block, row }: { block: Block; row: Row }) {
  const value = row[block.field] ?? '';
  if (block.type === 'images') {
    const images = values(value);
    return (
      <div
        className="image-gallery"
        style={{
          gridTemplateColumns: `repeat(${images.length > 1 ? 2 : 1},minmax(0,1fr))`,
        }}
      >
        {images.map((url, i) => (
          <ImageValue key={`${i}-${url}`} url={url} />
        ))}
      </div>
    );
  }
  if (block.type === 'icons')
    return values(value).map((text, i) => <span key={i}>{text}</span>);
  return (
    value || <span className="empty-value">Brak danych: {block.field}</span>
  );
}
export function ImageValue({ url }: { url: string }) {
  // Associate the error with its URL; changing records immediately tries the new image.
  const [failedUrl, setFailedUrl] = useState<string>();
  const safe = safeImage(url);
  return safe && failedUrl !== url ? (
    <img
      src={safe}
      alt="Zdjęcie produktu"
      draggable={false}
      onError={() => setFailedUrl(url)}
    />
  ) : (
    <span className="image-fallback">
      <ImageIcon size={20} /> Brak zdjęcia
    </span>
  );
}
