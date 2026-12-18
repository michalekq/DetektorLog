import { useEffect, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { getObjectUrl } from '@/lib/db';
import { SEED_PHOTO_URLS } from '@/lib/storage';

interface FindPhotoProps {
  findId: string;
  photoId?: string;
  className?: string;
}

/** Resolves a photo either from IndexedDB (user photos) or a seed URL. */
export function FindPhoto({ findId, photoId, className }: FindPhotoProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let revoke: string | null = null;
    let alive = true;
    if (photoId) {
      getObjectUrl(photoId).then((u) => {
        if (!alive) return;
        if (u) {
          revoke = u;
          setUrl(u);
        } else {
          setMissing(true);
        }
      });
    } else {
      setUrl(SEED_PHOTO_URLS[findId] ?? null);
      setMissing(!SEED_PHOTO_URLS[findId]);
    }
    return () => {
      alive = false;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [findId, photoId]);

  if (!url) {
    return (
      <div
        className={`flex items-center justify-center bg-field-700 text-field-600 ${className ?? ''}`}
      >
        {missing || photoId ? (
          <ImageIcon className="h-8 w-8 text-neutral-500" />
        ) : (
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-500 border-t-transparent" />
        )}
      </div>
    );
  }

  return <img src={url} alt="" className={className} draggable={false} />;
}
