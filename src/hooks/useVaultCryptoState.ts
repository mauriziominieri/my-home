import { useEffect, useState } from 'react';
import {
  getVaultCryptoState,
  subscribeVaultCryptoState,
  VaultCryptoStateSnapshot,
} from '../utils/vaultCrypto';

export function useVaultCryptoState(): VaultCryptoStateSnapshot {
  const [state, setState] = useState<VaultCryptoStateSnapshot>(() => getVaultCryptoState());

  useEffect(() => {
    setState(getVaultCryptoState());
    return subscribeVaultCryptoState(() => {
      setState(getVaultCryptoState());
    });
  }, []);

  return state;
}
