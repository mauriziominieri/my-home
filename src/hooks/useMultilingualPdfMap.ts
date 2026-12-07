import { useEffect, useMemo, useState } from 'react';
import { getLocalVaultFile, getVaultFile } from '../utils/documentVault';
import {
  buildPdfMultilangCacheKey,
  detectPdfMultilingual,
  getCachedPdfMultilingual,
  isAlreadySingleItalianPdfMetadata,
  setCachedPdfMultilingual,
} from '../utils/pdfItalianExtractor';
import {
  getVaultCryptoState,
  isEncryptedVaultBlob,
  subscribeVaultCryptoState,
} from '../utils/vaultCrypto';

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
  options?: { allowRemoteFetch?: boolean }
): Record<string, boolean> {
  const allowRemoteFetch = options?.allowRemoteFetch ?? true;
  const [vaultUnlocked, setVaultUnlocked] = useState(
    () => getVaultCryptoState().unlocked
  );

  useEffect(() => {
    return subscribeVaultCryptoState(() => {
      setVaultUnlocked(getVaultCryptoState().unlocked);
    });
  }, []);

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

  const [resolvedMap, setResolvedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;

    const initialMap: Record<string, boolean> = {};
    const pendingToInspect: Array<{
      candidate: MultilingualPdfCandidate;
      cacheKey: string;
    }> = [];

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
        initialMap[c.id] = false;
        continue;
      }

      const cacheKey = buildPdfMultilangCacheKey({
        fileKey: c.fileKey,
        fileSize: c.fileSize,
        fileName: c.fileName,
      });
      const cached = getCachedPdfMultilingual(cacheKey);
      if (cached !== undefined) {
        initialMap[c.id] = cached;
        continue;
      }

      if (c.isEncrypted && !vaultUnlocked) {
        initialMap[c.id] = false;
        continue;
      }

      pendingToInspect.push({ candidate: c, cacheKey });
    }

    setResolvedMap(initialMap);

    if (pendingToInspect.length === 0) {
      return () => {
        cancelled = true;
      };
    }

    void (async () => {
      for (const { candidate, cacheKey } of pendingToInspect) {
        if (cancelled) return;
        let isMulti = false;
        let inspectedSuccessfully = false;

        try {
          let blob: Blob | null = null;
          let resolvedFileName = candidate.fileName;
          const localRec = await getLocalVaultFile(candidate.fileKey!);
          if (localRec?.blob && localRec.blob.size > 0) {
            const localEncrypted =
              Boolean(localRec.encrypted) || (await isEncryptedVaultBlob(localRec.blob));
            if (!localEncrypted) {
              blob = localRec.blob;
              resolvedFileName = localRec.fileName || resolvedFileName;
            } else if (vaultUnlocked) {
              const dec = await getVaultFile(candidate.fileKey!);
              if (dec?.blob && dec.blob.size > 0) {
                blob = dec.blob;
                resolvedFileName = dec.fileName || resolvedFileName;
              }
            }
          } else if (allowRemoteFetch && (!candidate.isEncrypted || vaultUnlocked)) {
            const fetched = await getVaultFile(candidate.fileKey!);
            if (fetched?.blob && fetched.blob.size > 0) {
              blob = fetched.blob;
              resolvedFileName = fetched.fileName || resolvedFileName;
            }
          }

          if (cancelled) return;

          if (blob && blob.size > 0) {
            if (
              isAlreadySingleItalianPdfMetadata({
                fileName: resolvedFileName,
                notes: candidate.notes,
              })
            ) {
              isMulti = false;
            } else {
              isMulti = await detectPdfMultilingual(blob);
            }
            inspectedSuccessfully = true;
          }
        } catch {
          inspectedSuccessfully = false;
        }

        if (cancelled) return;

        if (inspectedSuccessfully) {
          setCachedPdfMultilingual(cacheKey, isMulti);
          setResolvedMap((prev) =>
            prev[candidate.id] === isMulti
              ? prev
              : { ...prev, [candidate.id]: isMulti }
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [candidatesSig, vaultUnlocked, allowRemoteFetch]);

  return resolvedMap;
}
