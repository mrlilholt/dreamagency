import { useEffect, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { arcadePolicyRef } from '../lib/arcadeService';
import { normalizeArcadePolicy } from '../lib/arcadePolicy';

export function useArcadePolicy() {
  const [policy, setPolicy] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => onSnapshot(arcadePolicyRef(), (snap) => {
    setPolicy(normalizeArcadePolicy(snap.data())); setError('');
  }, () => setError('Arcade settings could not load. Try again when connected.')), []);
  return { policy, error };
}
