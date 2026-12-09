import { useMemo } from 'react';
import {
  buildPdfMultilangCacheKey,
  getCachedPdfMultilingual,
  isAlreadySingleItalianPdfMetadata,
} from '../utils/pdfItalianExtractor';

export interface MultilingualPdfCandidate {
  id: string;
  fileKey?: string;
  fileName?: string;
  fileSize?: number;
  notes?: string;
  isPdf: boolean;
  isEncrypted?: boolean;
  isLinkOnly?: boolean;
  isCedolino?: boolean;
}

export function useMultilingualPdfMap(
  candidates: MultilingualPdfCandidate[],
  _options?: { allowRemoteFetch?: boolean }
): Record<string, boolean> {
  const candidatesSig = useMemo(
    () =>
      candidates
        .map(
          (c) =>
            `${c.id}|${c.fileKey || ''}|${c.fileSize || 0}|${c.fileName || ''}|${
              c.isPdf ? 1 : 0
            }|${c.isEncrypted ? 1 : 0}|${c.isLinkOnly ? 1 : 0}|${
              c.isCedolino ? 1 : 0
            }|${c.notes || ''}`
        )
        .join(';'),
    [candidates]
  );

  return useMemo(() => {
    const resolved: Record<string, boolean> = {};
    for (const c of candidates) {
      if (
        !c.isPdf ||
        c.isCedolino ||
        c.isLinkOnly ||
        !c.fileKey ||
        isAlreadySingleItalianPdfMetadata({
          fileName: c.fileName,
          notes: c.notes,
        })
      ) {
        resolved[c.id] = false;
        continue;
      }

      const cacheKey = buildPdfMultilangCacheKey({
        fileKey: c.fileKey,
        fileSize: c.fileSize,
        fileName: c.fileName,
      });
      const cached = getCachedPdfMultilingual(cacheKey);
      resolved[c.id] = cached ?? false;
    }
    return resolved;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidatesSig]);
}
